import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { collectedIntentIds } from "@/lib/payments/booking-collected";
import { syncRefundsForIntent } from "@/lib/payments/refund-sync.server";
import { fillStripeFee } from "@/lib/payments/stripe-fee.server";
import { effectiveCommission } from "@/lib/tripper/commission";
import { assessManualLanding, type ManualLandingFacts } from "./manual-landing";
import { hasPayoutItems, lockTrippers } from "./payout-lock.server";

/**
 * A booking paid before the commission system has no BookingCommissionSnapshot.
 * An admin may create one by hand with only the Landing Tripper (never the
 * Linked Tripper: that 2% did not exist when it was paid). The record is marked
 * with who made it and when (`manualSetAt`), which is also the only thing that
 * lets a later correction through: a record frozen at payment has no
 * `manualSetAt` and every write here requires it, inside the write itself.
 */

const TRIP_SELECT = {
  status: true,
  paymentMode: true,
  topUpDeadline: true,
  payment: {
    select: {
      provider: true,
      status: true,
      amount: true,
      refundedAmount: true,
      stripePaymentIntentId: true,
      providerPaymentId: true,
      shares: { select: { amount: true, status: true, kind: true, stripePaymentIntentId: true } },
    },
  },
  commissionSnapshot: {
    select: {
      id: true,
      manualSetAt: true,
      refundsConfirmedAt: true,
      landingTripperId: true,
      linkedTripperId: true,
      referrerTripperId: true,
      costs: { select: { finalizedAt: true } },
      payoutItems: { select: { role: true }, take: 1 },
    },
  },
} satisfies Prisma.TripRequestSelect;

type TripRow = Prisma.TripRequestGetPayload<{ select: typeof TRIP_SELECT }>;

/** Active Trippers only: the same visibility rule the landing links use. */
const ACTIVE_TRIPPER = { roles: { has: "TRIPPER" as const }, isActive: true, deactivatedAt: null };

/** Costs not final: no costs row yet, or one an admin has not marked final. */
const COSTS_OPEN: Prisma.BookingCommissionSnapshotWhereInput = {
  OR: [{ costs: { is: null } }, { costs: { finalizedAt: null } }],
};

export type ManualLandingError =
  | "trip_not_found"
  | "not_paid"
  | "collecting"
  | "tripper_not_found"
  | "tripper_required"
  | "frozen_at_payment"
  | "costs_final"
  | "commission_paid"
  | "no_commission_record"
  | "conflict";

export type ManualLandingResult =
  | { ok: true; refundsConfirmed: boolean }
  | { ok: false; status: 404 | 409 | 422; error: ManualLandingError };

const fail = (status: 404 | 409 | 422, error: ManualLandingError): ManualLandingResult => ({ ok: false, status, error });

const readTrip = (client: Prisma.TransactionClient | typeof prisma, tripId: string) =>
  client.tripRequest.findUnique({ where: { id: tripId }, select: TRIP_SELECT });

/** Why a booking's record cannot be changed by hand, or null when it can. */
function lockedReason(
  snapshot: NonNullable<TripRow["commissionSnapshot"]>,
): "frozen_at_payment" | "commission_paid" | "costs_final" | null {
  if (snapshot.manualSetAt === null) return "frozen_at_payment";
  // A payout was computed from this Landing Tripper: it can never change or go away.
  if ((snapshot.payoutItems ?? []).length > 0) return "commission_paid";
  return snapshot.costs?.finalizedAt ? "costs_final" : null;
}

/**
 * Reads the refunds of every charge from Stripe, outside any transaction, and
 * stamps `refundsConfirmedAt` only when every charge was recorded. Anything
 * else (a Stripe error, an intent we cannot place, a non-USD refund) leaves it
 * unset, which the admin sees as "refund total not confirmed" with a retry.
 */
async function syncRefunds(tripId: string, intentIds: string[]): Promise<boolean> {
  let confirmed = true;
  for (const intentId of intentIds) {
    try {
      if ((await syncRefundsForIntent(intentId)) !== "recorded") confirmed = false;
    } catch (error) {
      confirmed = false;
      console.error("[manual-landing] refund sync failed:", tripId, intentId, error);
    }
  }
  if (confirmed) {
    await prisma.bookingCommissionSnapshot.updateMany({
      where: { tripRequestId: tripId, manualSetAt: { not: null } },
      data: { refundsConfirmedAt: new Date() },
    });
  }
  return confirmed;
}

/**
 * Sets, corrects or (with `tripperId` null) removes the Landing Tripper of a
 * booking paid before launch.
 *
 * - No record yet: the booking must really have been paid (see
 *   {@link assessManualLanding}); the record is created, then the refunds of
 *   each charge are synced from Stripe and the Stripe fee is tried.
 * - A hand-set record: changed only while its costs are not final.
 * - A record frozen at payment: never changed, even one frozen with no Tripper.
 * - Removal clears the Landing Tripper and keeps the record (and its costs),
 *   still marked as set by hand, so a Tripper can be picked again later.
 */
export async function setManualLandingTripper(
  tripId: string,
  tripperId: string | null,
  admin: { id: string },
): Promise<ManualLandingResult> {
  const trip = await readTrip(prisma, tripId);
  if (!trip) return fail(404, "trip_not_found");
  const existing = trip.commissionSnapshot;
  if (existing) {
    const locked = lockedReason(existing);
    if (locked) return fail(409, locked);
  } else if (tripperId === null) {
    return fail(422, "tripper_required");
  }

  const tripper = tripperId
    ? await prisma.user.findFirst({
        where: { id: tripperId, ...ACTIVE_TRIPPER },
        select: { id: true, name: true, tripperSlug: true, commission: true },
      })
    : null;
  if (tripperId && !tripper) return fail(422, "tripper_not_found");

  const who = await prisma.user.findUnique({ where: { id: admin.id }, select: { name: true } });
  const landing = tripper
    ? {
        landingTripperId: tripper.id,
        landingTripperName: tripper.name,
        landingTripperSlug: tripper.tripperSlug,
        landingRate: effectiveCommission(tripper.commission),
      }
    : { landingTripperId: null, landingTripperName: null, landingTripperSlug: null, landingRate: null };
  const manual = { manualSetAt: new Date(), manualSetById: admin.id, manualSetByName: who?.name ?? null };

  if (existing) {
    // The guards live in the write: a record frozen at payment, or costs
    // finalized after the read above, match no row. A payout is checked after
    // taking the same Tripper locks the payout takes, so the two cannot race.
    const written = await prisma.$transaction(async (tx) => {
      await lockTrippers(tx, [existing.landingTripperId, existing.linkedTripperId, existing.referrerTripperId, tripperId]);
      if (await hasPayoutItems(tx, existing.id)) return "commission_paid" as const;
      const { count } = await tx.bookingCommissionSnapshot.updateMany({
        where: { id: existing.id, manualSetAt: { not: null }, ...COSTS_OPEN },
        data: { ...landing, ...manual },
      });
      return count;
    });
    if (written === "commission_paid") return fail(409, "commission_paid");
    if (written === 1) return { ok: true, refundsConfirmed: existing.refundsConfirmedAt !== null };
    const now = (await readTrip(prisma, tripId))?.commissionSnapshot;
    return fail(409, (now && lockedReason(now)) ?? "conflict");
  }

  const outcome = await prisma.$transaction(async (tx): Promise<{ refused: ManualLandingResult } | { refused?: undefined; intentIds: string[] }> => {
    const fresh = await readTrip(tx, tripId);
    if (!fresh) return { refused: fail(404, "trip_not_found") };
    if (fresh.commissionSnapshot) return { refused: fail(409, "conflict") };
    const assessment = assessManualLanding(fresh as ManualLandingFacts);
    if (!assessment.eligible) return { refused: fail(409, assessment.reason) };
    const { count } = await tx.bookingCommissionSnapshot.createMany({
      data: [
        {
          tripRequestId: tripId,
          ...landing,
          ...manual,
          // Free: no Stripe charge, so the fee is known to be 0. No Stripe id at
          // all: the fee can never be read, so it is typed in the existing manual
          // fee field, which opens for UNSUPPORTED_CURRENCY.
          ...(assessment.free
            ? { stripeFeeUsd: 0, stripeFeeStatus: "SETTLED", stripeFeeCheckedAt: new Date() }
            : assessment.intentIds.length === 0
              ? { stripeFeeStatus: "UNSUPPORTED_CURRENCY", stripeFeeCheckedAt: new Date() }
              : {}),
          // Nothing to ask Stripe about: the refund total is trivially confirmed.
          ...(assessment.intentIds.length === 0 ? { refundsConfirmedAt: new Date() } : {}),
        },
      ],
      skipDuplicates: true,
    });
    return count === 1 ? { intentIds: assessment.intentIds } : { refused: fail(409, "conflict") };
  });
  if (outcome.refused) return outcome.refused;

  const refundsConfirmed = outcome.intentIds.length === 0 ? true : await syncRefunds(tripId, outcome.intentIds);
  if (outcome.intentIds.length > 0) {
    // The hourly job would do it anyway; a failure here must not undo the record.
    await fillStripeFee(tripId).catch((error) => console.error("[manual-landing] fee not filled yet:", tripId, error));
  }
  return { ok: true, refundsConfirmed };
}

/** Tries the Stripe refund sync again for a hand-made record whose total is not confirmed. */
export async function retryManualRefundSync(tripId: string): Promise<ManualLandingResult> {
  const trip = await readTrip(prisma, tripId);
  if (!trip) return fail(404, "trip_not_found");
  const snapshot = trip.commissionSnapshot;
  if (!snapshot) return fail(404, "no_commission_record");
  if (snapshot.manualSetAt === null) return fail(409, "frozen_at_payment");
  const intentIds = collectedIntentIds({ paymentMode: trip.paymentMode, payment: trip.payment });
  return { ok: true, refundsConfirmed: await syncRefunds(tripId, intentIds) };
}

export interface ManualLandingTripperOption {
  id: string;
  name: string;
  tripperSlug: string | null;
  /** Fraction (0.15 = 15%) the Tripper would be recorded at today. */
  rate: number;
}

export type ManualLandingState =
  | { state: "can_set" | "can_correct"; trippers: ManualLandingTripperOption[] }
  | { state: "locked" | "frozen_at_payment" | "commission_paid" | "not_eligible"; trippers: [] };

/** What an admin may do on this booking, plus the active Trippers to pick from when they may set one. */
export async function loadManualLandingState(tripId: string): Promise<ManualLandingState | null> {
  const trip = await readTrip(prisma, tripId);
  if (!trip) return null;
  const snapshot = trip.commissionSnapshot;
  let state: "can_set" | "can_correct" | "locked" | "frozen_at_payment" | "commission_paid" | "not_eligible";
  if (snapshot) {
    const locked = lockedReason(snapshot);
    state = locked === "frozen_at_payment" || locked === "commission_paid" ? locked : locked ? "locked" : "can_correct";
  } else {
    state = assessManualLanding(trip as ManualLandingFacts).eligible ? "can_set" : "not_eligible";
  }
  if (state !== "can_set" && state !== "can_correct") return { state, trippers: [] };
  const trippers = await prisma.user.findMany({
    where: ACTIVE_TRIPPER,
    orderBy: { name: "asc" },
    select: { id: true, name: true, tripperSlug: true, commission: true },
  });
  return {
    state,
    trippers: trippers.map(({ commission, ...t }) => ({ ...t, rate: effectiveCommission(commission) })),
  };
}
