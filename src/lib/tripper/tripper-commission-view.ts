import type {
  LandingCommissionEntry,
  LinkedCommissionEntry,
  PriorSystemEntry,
  ReferrerCommissionEntry,
  TripperCommissionEntry,
  TripperCommissionReason,
} from "@/types/tripper";
import type { CommissionBeneficiary } from "./commission-calculator";
import { settleCommission } from "./commission-payout";
import {
  computeBookingFacts,
  toUsd,
  type TripFacts,
} from "./commission-facts.server";

/**
 * Role-specific projection of a booking's commission for the Tripper page.
 * Each role gets its own whitelisted shape built field by field: never spread
 * the admin result here. Nothing is calculated in this file; amounts come from
 * `calculateBookingCommission` through `computeBookingFacts`.
 *
 * A booking gives a Tripper one entry per role they hold, except a Landing
 * Tripper who is also Linked (one Landing entry). The referrer is separate:
 * the same person may be Linked (net sales) and the referrer (margin).
 */

interface EntryInput {
  tripperId: string;
  bookingId: string;
  paidAt: Date;
  trip: TripFacts;
}

const reasonOf = (b: CommissionBeneficiary): TripperCommissionReason | null =>
  b.reason === "BUYER" || b.reason === "NO_BASE" ? b.reason : null;

export function priorSystemEntry(
  bookingId: string,
  paidAt: Date,
): PriorSystemEntry {
  return {
    view: "PRIOR_SYSTEM",
    bookingId,
    paidAt: paidAt.toISOString(),
    state: "PRIOR_SYSTEM",
  };
}

type PayoutFields = Pick<LandingCommissionEntry, "state" | "payout" | "paidUsd" | "adjustmentUsd">;

/**
 * State and payout facts of one role. Any payout item makes the commission PAID,
 * whatever the trip status is by then; the payout date and reference go only to
 * the Tripper the payout was made to.
 */
function payoutFields(
  b: CommissionBeneficiary,
  snapshot: NonNullable<TripFacts["commissionSnapshot"]>,
  tripperId: string,
): PayoutFields {
  const items = (snapshot.payoutItems ?? []).filter((i) => i.role === b.role);
  if (items.length === 0) {
    return { state: b.state, payout: null, paidUsd: null, adjustmentUsd: null };
  }
  const { paidCents, owedCents } = settleCommission({
    amountCents: b.amountCents,
    state: b.state,
    paidCents: items.map((i) => i.amountCents),
  });
  const first = items.find((i) => i.isInitial && i.payout.tripperId === tripperId);
  return {
    state: "PAID",
    payout: first
      ? {
          date: first.payout.payoutDate.toISOString(),
          method: first.payout.method,
          reference: first.payout.reference,
        }
      : null,
    paidUsd: paidCents / 100,
    adjustmentUsd: owedCents === 0 ? null : owedCents / 100,
  };
}

/** Empty when the booking does not name this Tripper. */
export function toTripperCommissionEntries({
  tripperId,
  bookingId,
  paidAt,
  trip,
}: EntryInput): TripperCommissionEntry[] {
  const snapshot = trip.commissionSnapshot;
  if (!snapshot) return [priorSystemEntry(bookingId, paidAt)];

  const { costs, collected, fee, result } = computeBookingFacts(trip, snapshot);
  const mine = result.beneficiaries.filter((b) => b.tripperId === tripperId);
  // One entry per booking: a Landing Tripper who is also Linked sees only the Landing one.
  const landing = mine.find((b) => b.role === "LANDING");
  const linked = mine.find((b) => b.role === "LINKED");
  const referrer = mine.find((b) => b.role === "REFERRER");
  const common = {
    bookingId,
    paidAt: paidAt.toISOString(),
    tripCancelled: trip.status === "CANCELLED",
  };

  const out: TripperCommissionEntry[] = [];
  if (landing) {
    const known = landing.state !== "PENDING_CALCULATION";
    const entry: LandingCommissionEntry = {
      view: "LANDING",
      ...common,
      ...payoutFields(landing, snapshot, tripperId),
      rate: landing.rate,
      reason: reasonOf(landing),
      alsoLinked: linked !== undefined,
      amountChargedUsd: known ? collected.chargedCents / 100 : null,
      refundsUsd: known ? collected.refundsCents / 100 : null,
      passedOnTaxesUsd: known ? (costs?.passedOnTaxesUsd ?? null) : null,
      costs: {
        transportationUsd: known ? (costs?.transportationUsd ?? null) : null,
        hotelUsd: known ? (costs?.hotelUsd ?? null) : null,
        activitiesUsd: known ? (costs?.activitiesUsd ?? null) : null,
        extrasUsd: known ? (costs?.extrasUsd ?? null) : null,
      },
      stripeFeeUsd: known ? toUsd(fee.amountCents) : null,
      marginUsd: toUsd(result.marginCents),
      commissionUsd: toUsd(landing.amountCents),
    };
    out.push(entry);
  } else if (linked) {
    const known = linked.state !== "PENDING_CALCULATION";
    const entry: LinkedCommissionEntry = {
      view: "LINKED",
      ...common,
      ...payoutFields(linked, snapshot, tripperId),
      rate: linked.rate,
      reason: reasonOf(linked),
      netSalesUsd: known ? toUsd(result.netSalesCents) : null,
      commissionUsd: toUsd(linked.amountCents),
    };
    out.push(entry);
  }

  if (referrer) {
    const entry: ReferrerCommissionEntry = {
      view: "REFERRER",
      ...common,
      ...payoutFields(referrer, snapshot, tripperId),
      rate: referrer.rate,
      reason: reasonOf(referrer),
      marginUsd: toUsd(result.marginCents),
      commissionUsd: toUsd(referrer.amountCents),
    };
    out.push(entry);
  }
  return out;
}
