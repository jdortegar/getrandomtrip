import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import Stripe from "stripe";
import { isTripStartDateEligible, validateTripDates } from "@/lib/helpers/tripCalendarDate";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { canSplitPayment, getCheckoutPaxDetails } from "@/lib/helpers/checkout-party";
import { RETRYABLE_PAYMENT_STATUSES } from "@/lib/helpers/checkout-trip";
import { upsertPaymentForTripCheckout } from "@/lib/db/payment";
import { revertExpiredPendingPayment } from "@/lib/db/tripRequest";
import { priceTripWithPromo } from "@/lib/payments/trip-promo-pricing.server";
import {
  maxTopUpCents,
  splitInitialShares,
  type TripDiscount,
  withTripDiscount,
} from "@/lib/payments/split-shares";
import { parseCompanionEmails } from "@/lib/payments/companion-emails";
import { computeTripBill } from "@/lib/payments/trip-bill.server";
import type { PaymentMode } from "@prisma/client";

const fail = (error: string, status: number, errorCode?: string) =>
  NextResponse.json({ error, ...(errorCode ? { errorCode } : {}) }, { status });

/** One quote path for initial checkout, traveler changes, and promo apply/remove. */
export async function checkoutQuoteResponse(
  request: NextRequest,
  mode: "refresh" | "apply" | "remove" = "refresh",
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return fail("Unauthorized", 401);
    let body: {
      tripId?: string;
      promoCode?: string | null;
      paymentMode?: PaymentMode;
      companionEmails?: unknown;
    };
    try {
      body = await request.json();
    } catch {
      return fail("Invalid request body", 400);
    }
    const { tripId } = body;
    if (!tripId) return fail("tripId is required", 400);
    if (body.promoCode != null && typeof body.promoCode !== "string") {
      return fail("Invalid promo code", 400);
    }
    if (mode === "apply" && !body.promoCode?.trim()) {
      return fail("promoCode is required", 400);
    }
    if (
      body.paymentMode !== undefined &&
      body.paymentMode !== "TOTAL" &&
      body.paymentMode !== "INDIVIDUAL"
    ) {
      return fail("Invalid payment mode", 400);
    }

    let trip = await prisma.tripRequest.findUnique({
      where: { id: tripId },
      include: { payment: true, travelers: true },
    });
    if (!trip) return fail("Trip not found", 404);
    if (trip.userId !== session.user.id) return fail("Forbidden", 403);
    const dateError = validateTripDates(trip);
    if (dateError || !isTripStartDateEligible(trip.startDate, trip.type)) {
      return fail(dateError ?? "Departure date is required", 400, "INVALID_TRIP_DATES");
    }
    const status = await revertExpiredPendingPayment(trip);
    if (!["SAVED", "PENDING_PAYMENT"].includes(status))
      return fail("Trip is not in a payable state", 409);
    // Expiry reversion writes updatedAt. Quote the new snapshot, not the version
    // that existed before our own write (the atomic persistence guard uses it).
    if (status !== trip.status) {
      trip = await prisma.tripRequest.findUnique({
        where: { id: tripId },
        include: { payment: true, travelers: true },
      });
      if (!trip) return fail("Trip not found", 404);
      const refreshedDateError = validateTripDates(trip);
      if (refreshedDateError || !isTripStartDateEligible(trip.startDate, trip.type)) {
        return fail(refreshedDateError ?? "Departure date is required", 400, "INVALID_TRIP_DATES");
      }
    }
    if (
      !["SAVED", "PENDING_PAYMENT"].includes(trip.status) ||
      (trip.payment &&
        !(RETRYABLE_PAYMENT_STATUSES as readonly string[]).includes(
          trip.payment.status,
        ))
    ) {
      return fail("Trip is not in a payable state", 409);
    }

    const paxDetails = getCheckoutPaxDetails(trip);
    const pax = paxDetails.adults + paxDetails.minors;
    // Only an explicit INDIVIDUAL request is rejected when the split is
    // invalid; a saved split that no longer fits the party quotes the total.
    let paymentMode: PaymentMode =
      body.paymentMode ?? trip.paymentMode ?? "TOTAL";
    let companionEmails: string[] = [];
    if (paymentMode === "INDIVIDUAL") {
      const explicit = body.paymentMode === "INDIVIDUAL";
      const raw =
        body.companionEmails ??
        (trip.travelers ?? [])
          .filter((t) => t.kind === "ADULT" && t.userId === null)
          .map((t) => t.email);
      const parsed = !canSplitPayment(paxDetails)
        ? null
        : parseCompanionEmails(raw, paxDetails.adults - 1, session.user.email);
      if (!parsed && explicit) {
        return !canSplitPayment(paxDetails)
          ? fail("Individual payment needs another adult", 400, "INDIVIDUAL_REQUIRES_COMPANIONS")
          : fail("Invalid companion emails", 400, "INVALID_COMPANION_EMAILS");
      }
      if (parsed) companionEmails = parsed;
      else paymentMode = "TOTAL";
    }
    const { level, totalsAt, totals } = await computeTripBill(trip, pax);
    if (!Number.isFinite(totals.totalTrip) || totals.totalTrip <= 0) {
      return fail("Could not compute payment amount", 422);
    }

    const stripe = getStripe();
    let existing: Stripe.PaymentIntent | null = null;
    if (trip.payment?.stripePaymentIntentId) {
      try {
        existing = await stripe.paymentIntents.retrieve(
          trip.payment.stripePaymentIntentId,
        );
      } catch (error) {
        // An ambiguous failure must never result in a second live intent.
        if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) {
          return fail("Failed to verify existing payment intent", 502);
        }
      }
    }
    if (
      existing &&
      ["processing", "succeeded", "requires_capture"].includes(existing.status)
    ) {
      return fail("Payment already in progress, please retry", 409);
    }

    const code =
      (mode === "remove"
        ? null
        : body.promoCode !== undefined
          ? body.promoCode
          : (existing?.metadata?.promoCode ?? trip.payment?.promoCode)
      )
        ?.trim()
        .toUpperCase() || null;
    let promoCodeId = "";
    let tripDiscount: TripDiscount = {};
    let discountedTripCents = Math.round(totals.totalTrip * 100);
    if (code) {
      const priced = await priceTripWithPromo({
        stripe,
        tripId,
        userId: session.user.id,
        tripOriginCountry: trip.originCountry,
        totalTrip: totals.totalTrip,
        code,
      });
      if (!priced.ok) {
        // A retained promo that cannot be repriced must not leave an old,
        // discounted intent confirmable from another open checkout tab.
        if (
          existing?.metadata?.promoCode === code &&
          existing.status !== "canceled"
        ) {
          try {
            await stripe.paymentIntents.cancel(existing.id);
          } catch {
            return fail("Payment already in progress, please retry", 409);
          }
        }
        return NextResponse.json(
          {
            error: priced.error,
            code,
            ...(priced.errorCode ? { errorCode: priced.errorCode } : {}),
          },
          { status: 400 },
        );
      }
      promoCodeId = priced.promoCodeId;
      tripDiscount = priced.tripDiscount;
      discountedTripCents = priced.discountedTripCents;
    }
    if (code && discountedTripCents === 0) {
      // The code covers the whole trip: nothing is charged, so no intent exists
      // and the booking is confirmed through /api/stripe/confirm-free.
      if (existing && existing.status !== "canceled") {
        try {
          await stripe.paymentIntents.cancel(existing.id);
        } catch {
          return fail("Payment already in progress, please retry", 409);
        }
      }
      await upsertPaymentForTripCheckout({
        userId: session.user.id,
        tripRequestId: tripId,
        provider: "stripe",
        amount: 0,
        currency: "USD",
        stripePaymentIntentId: null,
        expectedTripUpdatedAt: trip.updatedAt,
        paxDetails,
        level,
        previousPayment: trip.payment,
        previousPaymentMode: trip.paymentMode,
        promo: { code, promotionCodeId: promoCodeId, discountUsd: totals.totalTrip },
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
      return NextResponse.json({
        clientSecret: null,
        paymentIntentId: null,
        code,
        discountAmount: totals.totalTrip,
        total: 0,
        newTotal: 0,
        originalTotal: totals.totalTrip,
        totals,
        paxDetails,
        level,
        paymentMode: "TOTAL",
        tripTotal: 0,
      });
    }
    // Preserve the existing paid-checkout minimum for a code that leaves a
    // balance, so Stripe is never asked for less than USD 0.50.
    const tripAmountCents = Math.max(code ? 50 : 0, discountedTripCents);
    // INDIVIDUAL: the organizer is charged only their share of the discounted trip.
    const party = { invitedTravelerIds: companionEmails, minors: paxDetails.minors };
    const discountedAt = withTripDiscount(totalsAt, tripDiscount);
    // Emails stand in for traveler ids: companion rows are created on persistence.
    const split =
      paymentMode === "INDIVIDUAL" ? splitInitialShares(discountedAt, party) : null;
    const maxTopUp = split ? maxTopUpCents(discountedAt, party) : null;
    const amountCents = split
      ? Math.max(code ? 50 : 0, split.shares[0].amountCents)
      : tripAmountCents;
    const total = amountCents / 100;
    const tripTotal = tripAmountCents / 100;
    const discountAmount = Math.round((totals.totalTrip - tripTotal) * 100) / 100;
    const metadata = {
      tripId,
      userId: session.user.id,
      promoCode: code ?? "",
      promoCodeId,
      discountAmountUsd: String(discountAmount),
      paymentMode,
    };
    const canReuse =
      existing &&
      existing.status !== "canceled" &&
      existing.amount === amountCents &&
      (existing.metadata?.promoCode || null) === code &&
      (existing.metadata?.paymentMode || "TOTAL") === paymentMode &&
      existing.client_secret;
    let intent = existing;
    if (!canReuse) {
      if (existing && existing.status !== "canceled") {
        try {
          await stripe.paymentIntents.cancel(existing.id);
        } catch {
          return fail("Payment already in progress, please retry", 409);
        }
      }
      intent = await stripe.paymentIntents.create({
        amount: amountCents,
        currency: "usd",
        metadata,
      });
    }
    if (!intent?.client_secret)
      return fail("Failed to obtain payment client secret", 500);

    try {
      await upsertPaymentForTripCheckout({
        userId: session.user.id,
        tripRequestId: tripId,
        provider: "stripe",
        amount: tripTotal,
        currency: "USD",
        stripePaymentIntentId: intent.id,
        expectedTripUpdatedAt: trip.updatedAt,
        paxDetails,
        level,
        previousPayment: trip.payment,
        previousPaymentMode: trip.paymentMode,
        ...(split
          ? {
              split: {
                organizerCents: amountCents,
                companions: split.shares.slice(1).map((s) => ({
                  email: s.travelerId as string,
                  amountCents: s.amountCents,
                })),
              },
            }
          : {}),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
    } catch (error) {
      if (!canReuse)
        await stripe.paymentIntents.cancel(intent.id).catch(() => {});
      throw error;
    }

    return NextResponse.json({
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      code,
      discountAmount,
      total,
      newTotal: total,
      originalTotal: totals.totalTrip,
      totals,
      paxDetails,
      level,
      paymentMode,
      tripTotal,
      ...(split
        ? {
            split: {
              companionEmails,
              companionShare: split.shares[1].amountCents / 100,
              maxTopUp: {
                invitee: (maxTopUp?.inviteeCents ?? 0) / 100,
                organizer: (maxTopUp?.organizerCents ?? 0) / 100,
              },
            },
          }
        : {}),
    });
  } catch (error) {
    console.error("Checkout quote failed:", error);
    const status =
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 409
        ? 409
        : 500;
    return fail(
      error instanceof Error ? error.message : "Internal server error",
      status,
    );
  }
}
