import { Prisma } from "@prisma/client";
import type { AdminBookingCommission } from "@/lib/admin/types";
import { bookingCollected } from "@/lib/payments/booking-collected";
import { prisma } from "@/lib/prisma";
import {
  COST_FIELDS,
  missingForFinalize,
  type CostField,
  type CostsPatch,
  type ParsedCostsRequest,
} from "./booking-costs";
import { calculateBookingCommission, type CommissionStripeFee } from "./commission-calculator";

const toCents = (usd: number | null) => (usd === null ? null : Math.round(usd * 100));
const toUsd = (cents: number | null) => (cents === null ? null : cents / 100);

const TRIP_SELECT = {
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
      stripeFeeStatus: true,
      stripeFeeUsd: true,
      costs: true,
    },
  },
} satisfies Prisma.TripRequestSelect;

type TripFacts = Prisma.TripRequestGetPayload<{ select: typeof TRIP_SELECT }>;

function feeFor(snapshot: NonNullable<TripFacts["commissionSnapshot"]>): CommissionStripeFee {
  if (snapshot.stripeFeeStatus === "SETTLED" && snapshot.stripeFeeUsd !== null) {
    return { status: "SETTLED", amountCents: toCents(snapshot.stripeFeeUsd) as number };
  }
  // Stripe settled in another currency: the admin may type the fee in USD.
  const manual = snapshot.costs?.stripeFeeManualUsd ?? null;
  if (snapshot.stripeFeeStatus === "UNSUPPORTED_CURRENCY" && manual !== null) {
    return { status: "SETTLED", amountCents: toCents(manual) as number };
  }
  return {
    status: snapshot.stripeFeeStatus === "UNSUPPORTED_CURRENCY" ? "UNSUPPORTED_CURRENCY" : "PENDING",
    amountCents: null,
  };
}

function toAdminCommission(trip: TripFacts): AdminBookingCommission | null {
  const snapshot = trip.commissionSnapshot;
  if (!snapshot) return null;
  const costs = snapshot.costs;
  const collected = bookingCollected({ paymentMode: trip.paymentMode, payment: trip.payment });
  const fee = feeFor(snapshot);
  const result = calculateBookingCommission({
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
  const names = { LANDING: snapshot.landingTripperName, LINKED: snapshot.linkedTripperName };
  return {
    state: result.state,
    costs: {
      passedOnTaxesUsd: costs?.passedOnTaxesUsd ?? null,
      transportationUsd: costs?.transportationUsd ?? null,
      hotelUsd: costs?.hotelUsd ?? null,
      activitiesUsd: costs?.activitiesUsd ?? null,
      extrasUsd: costs?.extrasUsd ?? null,
      internalNotes: costs?.internalNotes ?? null,
      final: costs?.finalizedAt != null,
      finalizedAt: costs?.finalizedAt?.toISOString() ?? null,
      finalizedByName: costs?.finalizedByName ?? null,
    },
    amountChargedUsd: collected.chargedCents / 100,
    refundsUsd: collected.refundsCents / 100,
    refundNotRecorded: collected.refundNotRecorded,
    netSalesUsd: toUsd(result.netSalesCents),
    marginUsd: toUsd(result.marginCents),
    stripeFee: {
      status: snapshot.stripeFeeStatus as AdminBookingCommission["stripeFee"]["status"],
      amountUsd: snapshot.stripeFeeUsd,
      manualUsd: costs?.stripeFeeManualUsd ?? null,
    },
    beneficiaries: result.beneficiaries.map((b) => ({
      role: b.role,
      tripperName: names[b.role],
      rate: b.rate,
      baseKind: b.baseKind,
      baseUsd: toUsd(b.baseCents),
      amountUsd: toUsd(b.amountCents),
      state: b.state,
      reason: b.reason,
    })),
  };
}

/**
 * Costs and commissions of a booking, for the admin page only. Null when the
 * booking has no commission record (paid before the system). Callers must have
 * checked the admin role: internal notes and costs live in this result.
 */
export async function loadAdminBookingCommission(tripRequestId: string): Promise<AdminBookingCommission | null> {
  const trip = await prisma.tripRequest.findUnique({ where: { id: tripRequestId }, select: TRIP_SELECT });
  return trip ? toAdminCommission(trip) : null;
}

export type SaveCostsResult =
  | { ok: true; commission: AdminBookingCommission }
  | { ok: false; status: 404 | 409 | 422; error: string; fields?: CostField[] };

/**
 * Applies a validated costs request: save (partial allowed), finalize or reopen.
 * Final costs are locked until reopened; finalizing needs the taxes and the four
 * costs entered (0 counts).
 */
export async function saveBookingCosts(
  tripRequestId: string,
  request: Extract<ParsedCostsRequest, { ok: true }>,
  admin: { id: string },
): Promise<SaveCostsResult> {
  const trip = await prisma.tripRequest.findUnique({ where: { id: tripRequestId }, select: TRIP_SELECT });
  const snapshot = trip?.commissionSnapshot;
  if (!snapshot) return { ok: false, status: 404, error: "no_commission_record" };
  const existing = snapshot.costs;
  const { action, patch } = request;
  const isFinal = existing?.finalizedAt != null;

  if (action === "reopen") {
    if (existing && isFinal) {
      const { count } = await prisma.bookingCost.updateMany({
        where: { id: existing.id, finalizedAt: { not: null } },
        data: { finalizedAt: null, finalizedById: null, finalizedByName: null },
      });
      if (count === 0) return { ok: false, status: 409, error: "conflict" };
    }
    return { ok: true, commission: (await loadAdminBookingCommission(tripRequestId)) as AdminBookingCommission };
  }

  if (isFinal) return { ok: false, status: 409, error: "costs_final" };
  if ("stripeFeeManualUsd" in patch && snapshot.stripeFeeStatus !== "UNSUPPORTED_CURRENCY") {
    return { ok: false, status: 409, error: "fee_not_editable" };
  }

  let data: CostsPatch & { finalizedAt?: Date; finalizedById?: string; finalizedByName?: string | null } = { ...patch };
  if (action === "finalize") {
    const merged = Object.fromEntries(
      COST_FIELDS.map((f) => [f, f in patch ? (patch[f] ?? null) : (existing?.[f] ?? null)]),
    ) as Record<CostField, number | null>;
    const missing = missingForFinalize(merged);
    if (missing.length > 0) return { ok: false, status: 422, error: "missing_costs", fields: missing };
    const who = await prisma.user.findUnique({ where: { id: admin.id }, select: { name: true } });
    data = { ...data, finalizedAt: new Date(), finalizedById: admin.id, finalizedByName: who?.name ?? null };
  }

  if (existing) {
    const { count } = await prisma.bookingCost.updateMany({ where: { id: existing.id, finalizedAt: null }, data });
    if (count === 0) return { ok: false, status: 409, error: "costs_final" };
  } else {
    try {
      await prisma.bookingCost.create({ data: { snapshotId: snapshot.id, ...data } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return { ok: false, status: 409, error: "conflict" };
      }
      throw error;
    }
  }
  return { ok: true, commission: (await loadAdminBookingCommission(tripRequestId)) as AdminBookingCommission };
}
