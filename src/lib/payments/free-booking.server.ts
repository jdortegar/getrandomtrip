import type { TripRequest, Payment } from "@prisma/client";
import type Stripe from "stripe";
import { sendAdminNewBooking, sendBookingConfirmed } from "@/lib/email";
import { RETRYABLE_PAYMENT_STATUSES } from "@/lib/helpers/checkout-trip";
import { getCheckoutPaxDetails } from "@/lib/helpers/checkout-party";
import { isTripStartDateEligible, validateTripDates } from "@/lib/helpers/tripCalendarDate";
import { prisma } from "@/lib/prisma";
import { COMPLIMENTARY_PROVIDER } from "@/lib/payments/complimentary";
import { computeTripBill } from "@/lib/payments/trip-bill.server";
import { priceTripWithPromo } from "@/lib/payments/trip-promo-pricing.server";
import type { FreeBookingErrorCode } from "@/types/payments";

export type FreeBookingResult =
  | { ok: true; tripId: string }
  | {
      ok: false;
      status: number;
      error: string;
      errorCode?: FreeBookingErrorCode;
      /** The rejected promo code, when a promo rule refused it. */
      code?: string;
    };

const reject = (
  status: number,
  error: string,
  errorCode?: FreeBookingErrorCode,
  code?: string,
): FreeBookingResult => ({ ok: false, status, error, ...(errorCode ? { errorCode } : {}), ...(code ? { code } : {}) });

const notZero = () => reject(409, "Trip total is not zero", "TOTAL_NOT_ZERO");

const BOOKED_TRIP_STATUSES = ["CONFIRMED", "REVEALED", "COMPLETED"];

/** True once a free booking has already settled this trip. */
function isFreeBooked(trip: Pick<TripRequest, "status"> & { payment: Pick<Payment, "provider" | "status"> | null }) {
  return (
    BOOKED_TRIP_STATUSES.includes(trip.status) &&
    trip.payment?.provider === COMPLIMENTARY_PROVIDER &&
    trip.payment.status === "APPROVED"
  );
}

class LostClaim extends Error {}

/**
 * Confirms a single-payer trip whose promo code brings the server-computed total
 * to exactly USD 0. Mirrors the paid settlement (trip promoted to CONFIRMED,
 * Payment APPROVED, emails after commit for the winning confirmation only) but
 * creates no Stripe object and no sale notification. The promotion code id is
 * locked for the whole transaction so concurrent redemptions are serialized.
 */
export async function confirmFreeBooking(params: {
  stripe: Stripe;
  tripId: string;
  userId: string;
}): Promise<FreeBookingResult> {
  const { stripe, tripId, userId } = params;
  const trip = await prisma.tripRequest.findUnique({
    where: { id: tripId },
    include: { payment: true, travelers: true },
  });
  if (!trip) return reject(404, "Trip not found");
  if (trip.userId !== userId) return reject(403, "Forbidden");
  if (isFreeBooked(trip)) return { ok: true, tripId };

  const payment = trip.payment;
  if (
    !["SAVED", "PENDING_PAYMENT"].includes(trip.status) ||
    (payment && !(RETRYABLE_PAYMENT_STATUSES as readonly string[]).includes(payment.status))
  ) {
    return reject(409, "Trip is not in a payable state");
  }
  const dateError = validateTripDates(trip);
  if (dateError || !isTripStartDateEligible(trip.startDate, trip.type)) {
    return reject(400, dateError ?? "Departure date is required", "INVALID_TRIP_DATES");
  }
  // The checkout quote stores the code that brought the total to zero.
  const code = payment?.promoCode;
  const promotionCodeId = payment?.stripePromotionCodeId;
  if (!payment || !code || !promotionCodeId) return notZero();

  const paxDetails = getCheckoutPaxDetails(trip);
  const { totals } = await computeTripBill(trip, paxDetails.adults + paxDetails.minors);
  if (!Number.isFinite(totals.totalTrip) || totals.totalTrip <= 0) {
    return reject(422, "Could not compute payment amount");
  }

  let outcome: FreeBookingResult & { winner?: boolean };
  try {
    outcome = await prisma.$transaction(
      async (tx): Promise<FreeBookingResult & { winner?: boolean }> => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${promotionCodeId}))`;
        // Full re-validation inside the lock: a concurrent redemption has either
        // committed (and is counted here) or is still waiting behind us.
        const priced = await priceTripWithPromo({
          stripe,
          tripId,
          userId,
          tripOriginCountry: trip.originCountry,
          totalTrip: totals.totalTrip,
          code,
        });
        if (!priced.ok) {
          return reject(400, priced.error, priced.errorCode, code);
        }
        if (priced.promoCodeId !== promotionCodeId || priced.discountedTripCents !== 0) {
          return notZero();
        }
        const promoted = await tx.tripRequest.updateMany({
          where: { id: tripId, userId, status: { in: ["SAVED", "PENDING_PAYMENT"] } },
          data: { status: "CONFIRMED", paymentMode: "TOTAL", paymentDeadline: null, topUpDeadline: null },
        });
        if (promoted.count !== 1) {
          // A concurrent confirmation of this same trip won: repeating is harmless.
          const current = await tx.tripRequest.findUnique({
            where: { id: tripId },
            include: { payment: true },
          });
          return current && isFreeBooked(current)
            ? { ok: true, tripId }
            : reject(409, "Trip is not in a payable state");
        }
        // A trip that was quoted as INDIVIDUAL must not keep unpaid shares around.
        await tx.paymentShare.deleteMany({ where: { paymentId: payment.id } });
        const settled = await tx.payment.updateMany({
          where: { id: payment.id, status: { in: [...RETRYABLE_PAYMENT_STATUSES] } },
          data: {
            provider: COMPLIMENTARY_PROVIDER,
            amount: 0,
            currency: "USD",
            status: "APPROVED",
            stripePaymentIntentId: null,
            providerPaymentId: null,
            promoCode: code,
            stripePromotionCodeId: priced.promoCodeId,
            promoDiscountUsd: totals.totalTrip,
            paidAt: new Date(),
            updatedAt: new Date(),
          },
        });
        if (settled.count !== 1) throw new LostClaim();
        return { ok: true, tripId, winner: true };
      },
      // Promo validation calls Stripe while the lock is held.
      { timeout: 20000, maxWait: 10000 },
    );
  } catch (error) {
    if (error instanceof LostClaim) return reject(409, "Checkout changed, please retry");
    throw error;
  }

  // External side effects only after commit and only for the winning confirmation.
  if (outcome.ok && outcome.winner) {
    sendBookingConfirmed(tripId, userId);
    sendAdminNewBooking(tripId, userId);
  }
  return outcome.ok ? { ok: true, tripId } : outcome;
}
