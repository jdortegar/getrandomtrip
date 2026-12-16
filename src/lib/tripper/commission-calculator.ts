/**
 * The single place a booking's commissions are computed. Pure: no Prisma, no
 * network, no clock. All money is whole cents (integers); each commission is
 * rounded once, at the end, and is never negative.
 *
 * To add a role, add it to
 * {@link CommissionRole}, its frozen facts to {@link CommissionSnapshotFacts}
 * and one entry in `rules()`. To add a state (e.g. "PAID"), add it to
 * {@link CommissionState} and derive it in `stateFor()`.
 */

import type { CommissionRole } from "@/lib/constants/COMMISSION_ROLES";

export type { CommissionRole };
export type CommissionState = "PENDING_CALCULATION" | "CALCULATED" | "PAYABLE";
export type CommissionBaseKind = "MARGIN" | "NET_SALES";
/** Why a beneficiary earns nothing, when they listed one. */
export type CommissionZeroReason = "BUYER" | "SAME_AS_LANDING" | "NO_BASE";

/** What the booking froze when it was paid (a subset of BookingCommissionSnapshot). */
export interface CommissionSnapshotFacts {
  landingTripperId: string | null;
  /** Fraction (0.15 = 15%). Null when the booking had no Landing Tripper. */
  landingRate: number | null;
  linkedTripperId: string | null;
  /** Fraction (0.02 = 2%). Null when the booking had no Linked Tripper. */
  linkedRate: number | null;
  /** The Landing Tripper's referrer. Absent on snapshots frozen before referrers existed. */
  referrerTripperId?: string | null;
  /** Fraction (0.05 = 5%). Null or absent when the booking had no referrer. */
  referrerRate?: number | null;
}

/** Null = still empty, which is different from 0. */
export interface CommissionCosts {
  passedOnTaxesCents: number | null;
  transportationCents: number | null;
  hotelCents: number | null;
  activitiesCents: number | null;
  extrasCents: number | null;
  /** An admin marked the costs as final. */
  final: boolean;
}

export type CommissionStripeFee =
  | { status: "SETTLED"; amountCents: number }
  /** PENDING, UNSUPPORTED_CURRENCY (unless an admin typed it in USD): never 0. */
  | { status: "PENDING" | "UNSUPPORTED_CURRENCY"; amountCents: null };

export interface CommissionInput {
  snapshot: CommissionSnapshotFacts;
  /** The traveler who bought the trip. */
  buyerId: string;
  /** TripRequest status; the commission is payable only once it is COMPLETED. */
  tripStatus: string;
  /** What was really collected: for split payments, shares plus top-ups plus remainders. */
  amountChargedCents: number;
  refundsCents: number;
  costs: CommissionCosts | null;
  stripeFee: CommissionStripeFee;
}

export interface CommissionBeneficiary {
  role: CommissionRole;
  tripperId: string | null;
  rate: number;
  baseKind: CommissionBaseKind;
  /** Null while pending calculation. */
  baseCents: number | null;
  /** Null while pending calculation; never negative once known. */
  amountCents: number | null;
  state: CommissionState;
  reason: CommissionZeroReason | null;
}

export interface CommissionResult {
  state: CommissionState;
  /** Null while passed-on taxes are still empty. */
  netSalesCents: number | null;
  /** Null until costs are final and the Stripe fee is known. */
  marginCents: number | null;
  beneficiaries: CommissionBeneficiary[];
}

interface Rule {
  role: CommissionRole;
  tripperId: string | null;
  rate: number | null;
  baseKind: CommissionBaseKind;
  excludedReason: (buyerId: string) => CommissionZeroReason | null;
}

function rules(snapshot: CommissionSnapshotFacts): Rule[] {
  const isBuyer = (id: string | null) => (buyerId: string) => (id !== null && id === buyerId ? ("BUYER" as const) : null);
  const landingId = snapshot.landingTripperId;
  const linkedId = snapshot.linkedTripperId;
  const referrerId = snapshot.referrerTripperId ?? null;
  return [
    {
      role: "LANDING",
      tripperId: landingId,
      rate: snapshot.landingRate,
      baseKind: "MARGIN",
      excludedReason: isBuyer(landingId),
    },
    {
      role: "LINKED",
      tripperId: linkedId,
      rate: snapshot.linkedRate,
      baseKind: "NET_SALES",
      excludedReason: (buyerId) =>
        isBuyer(linkedId)(buyerId) ?? (linkedId !== null && linkedId === landingId ? "SAME_AS_LANDING" : null),
    },
    {
      // Paid on margin like the Landing Tripper, but on top of it: the 15% is never lowered.
      role: "REFERRER",
      tripperId: referrerId,
      rate: snapshot.referrerRate ?? null,
      baseKind: "MARGIN",
      excludedReason: isBuyer(referrerId),
    },
  ];
}

function stateFor(known: boolean, tripStatus: string): CommissionState {
  if (!known) return "PENDING_CALCULATION";
  return tripStatus === "COMPLETED" ? "PAYABLE" : "CALCULATED";
}

/** Rounds once, to the cent, after any binary-float noise from the rate. */
function commissionOf(baseCents: number, rate: number): number {
  return Math.max(0, Math.round(Number((baseCents * rate).toFixed(6))));
}

export function calculateBookingCommission(input: CommissionInput): CommissionResult {
  const { costs, stripeFee } = input;
  const netSalesCents =
    costs && costs.passedOnTaxesCents !== null
      ? input.amountChargedCents - input.refundsCents - costs.passedOnTaxesCents
      : null;

  const costParts = costs
    ? [costs.transportationCents, costs.hotelCents, costs.activitiesCents, costs.extrasCents]
    : [];
  const costsKnown = costs !== null && costs.final && costParts.every((c) => c !== null);
  const marginKnown = costsKnown && netSalesCents !== null && stripeFee.status === "SETTLED";
  const marginCents = marginKnown
    ? netSalesCents - (costParts as number[]).reduce((sum, c) => sum + c, 0) - (stripeFee.amountCents as number)
    : null;

  const state = stateFor(marginKnown, input.tripStatus);
  const beneficiaries = rules(input.snapshot)
    .filter((rule): rule is Rule & { rate: number } => rule.rate !== null)
    .map((rule): CommissionBeneficiary => {
      const base = rule.baseKind === "MARGIN" ? marginCents : marginKnown ? netSalesCents : null;
      const pending = { role: rule.role, tripperId: rule.tripperId, rate: rule.rate, baseKind: rule.baseKind, state };
      if (base === null) return { ...pending, baseCents: null, amountCents: null, reason: null };
      const excluded = rule.excludedReason(input.buyerId);
      if (excluded) return { ...pending, baseCents: base, amountCents: 0, reason: excluded };
      const amountCents = commissionOf(base, rule.rate);
      return { ...pending, baseCents: base, amountCents, reason: base <= 0 ? "NO_BASE" : null };
    });

  return { state, netSalesCents, marginCents, beneficiaries };
}
