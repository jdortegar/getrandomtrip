import type { Prisma } from "@prisma/client";
import { bookingCollected } from "@/lib/payments/booking-collected";
import {
  calculateBookingCommission,
  type CommissionResult,
  type CommissionStripeFee,
} from "./commission-calculator";

/**
 * Facts a booking's commissions are computed from, and the one place they are
 * turned into a {@link CommissionResult}. The admin page and the Tripper page
 * both go through {@link computeBookingFacts}, so they can never disagree.
 */

export const toCents = (usd: number | null) =>
  usd === null ? null : Math.round(usd * 100);
export const toUsd = (cents: number | null) =>
  cents === null ? null : cents / 100;

export const TRIP_SELECT = {
  userId: true,
  status: true,
  paymentMode: true,
  payment: {
    select: {
      amount: true,
      status: true,
      refundedAmount: true,
      shares: { select: { amount: true, status: true, kind: true } },
    },
  },
  commissionSnapshot: {
    select: {
      id: true,
      landingTripperId: true,
      landingTripperName: true,
      landingRate: true,
      linkedTripperId: true,
      linkedTripperName: true,
      linkedRate: true,
      referrerTripperId: true,
      referrerTripperName: true,
      referrerRate: true,
      stripeFeeStatus: true,
      stripeFeeUsd: true,
      costs: true,
      payoutItems: {
        select: {
          role: true,
          amountCents: true,
          isInitial: true,
          payout: { select: { tripperId: true, payoutDate: true, reference: true, method: true } },
        },
      },
    },
  },
} satisfies Prisma.TripRequestSelect;

export type TripFacts = Prisma.TripRequestGetPayload<{
  select: typeof TRIP_SELECT;
}>;
export type SnapshotFacts = NonNullable<TripFacts["commissionSnapshot"]>;

export function feeFor(snapshot: SnapshotFacts): CommissionStripeFee {
  if (
    snapshot.stripeFeeStatus === "SETTLED" &&
    snapshot.stripeFeeUsd !== null
  ) {
    return {
      status: "SETTLED",
      amountCents: toCents(snapshot.stripeFeeUsd) as number,
    };
  }
  // Stripe settled in another currency, or the fee never settles (an unpaid
  // organizer remainder): the admin may type the fee in USD.
  const manual = snapshot.costs?.stripeFeeManualUsd ?? null;
  if (manual !== null) {
    return { status: "SETTLED", amountCents: toCents(manual) as number };
  }
  return {
    status:
      snapshot.stripeFeeStatus === "UNSUPPORTED_CURRENCY"
        ? "UNSUPPORTED_CURRENCY"
        : "PENDING",
    amountCents: null,
  };
}

export function computeBookingFacts(trip: TripFacts, snapshot: SnapshotFacts) {
  const costs = snapshot.costs;
  const collected = bookingCollected({
    paymentMode: trip.paymentMode,
    payment: trip.payment,
  });
  const fee = feeFor(snapshot);
  const result: CommissionResult = calculateBookingCommission({
    snapshot,
    buyerId: trip.userId,
    tripStatus: trip.status,
    amountChargedCents: collected.chargedCents,
    refundsCents: collected.refundsCents,
    costs: {
      passedOnTaxesCents: toCents(costs?.passedOnTaxesUsd ?? null),
      transportationCents: toCents(costs?.transportationUsd ?? null),
      hotelCents: toCents(costs?.hotelUsd ?? null),
      activitiesCents: toCents(costs?.activitiesUsd ?? null),
      extrasCents: toCents(costs?.extrasUsd ?? null),
      final: costs?.finalizedAt != null,
    },
    stripeFee: fee,
  });
  return { costs, collected, fee, result };
}
