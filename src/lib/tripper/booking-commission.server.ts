import { Prisma } from "@prisma/client";
import type { AdminBookingCommission } from "@/lib/admin/types";
import { prisma } from "@/lib/prisma";
import { hasPayoutItems, lockTrippers } from "./payout-lock.server";
import {
  COST_FIELDS,
  missingForFinalize,
  type CostField,
  type CostsPatch,
  type ParsedCostsRequest,
} from "./booking-costs";
import { computeBookingFacts, toUsd, TRIP_SELECT, type TripFacts } from "./commission-facts.server";

function toAdminCommission(trip: TripFacts): AdminBookingCommission | null {
  const snapshot = trip.commissionSnapshot;
  if (!snapshot) return null;
  const { costs, collected, fee, result } = computeBookingFacts(trip, snapshot);
  const names = {
    LANDING: snapshot.landingTripperName,
    LINKED: snapshot.linkedTripperName,
    REFERRER: snapshot.referrerTripperName,
  };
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
    commissionPaid: (snapshot.payoutItems ?? []).length > 0,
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

type CostsOutcome = { ok: true } | Extract<SaveCostsResult, { ok: false }>;

/**
 * Applies a validated costs request: save (partial allowed), finalize or reopen.
 * Final costs are locked until reopened; finalizing needs the taxes and the four
 * costs entered (0 counts).
 *
 * Once any commission of the booking was paid out, the costs can never change
 * again: the payout was computed from them. The check lives in the write, after
 * the same Tripper row locks a payout takes (see payout-lock.server.ts), so a
 * payout and a costs change on one booking cannot race.
 */
export async function saveBookingCosts(
  tripRequestId: string,
  request: Extract<ParsedCostsRequest, { ok: true }>,
  admin: { id: string },
): Promise<SaveCostsResult> {
  const trip = await prisma.tripRequest.findUnique({ where: { id: tripRequestId }, select: TRIP_SELECT });
  const snapshot = trip?.commissionSnapshot;
  if (!snapshot) return { ok: false, status: 404, error: "no_commission_record" };
  const { action, patch } = request;
  const trippers = [snapshot.landingTripperId, snapshot.linkedTripperId, snapshot.referrerTripperId];

  let outcome: CostsOutcome;
  try {
    outcome = await prisma.$transaction(async (tx): Promise<CostsOutcome> => {
      await lockTrippers(tx, trippers);
      if (await hasPayoutItems(tx, snapshot.id)) return { ok: false, status: 409, error: "commission_paid" };

      const existing = snapshot.costs;
      const isFinal = existing?.finalizedAt != null;

      if (action === "reopen") {
        if (existing && isFinal) {
          const { count } = await tx.bookingCost.updateMany({
            where: { id: existing.id, finalizedAt: { not: null } },
            data: { finalizedAt: null, finalizedById: null, finalizedByName: null },
          });
          if (count === 0) return { ok: false, status: 409, error: "conflict" };
        }
        return { ok: true };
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
        const who = await tx.user.findUnique({ where: { id: admin.id }, select: { name: true } });
        data = { ...data, finalizedAt: new Date(), finalizedById: admin.id, finalizedByName: who?.name ?? null };
      }

      if (existing) {
        const { count } = await tx.bookingCost.updateMany({ where: { id: existing.id, finalizedAt: null }, data });
        if (count === 0) return { ok: false, status: 409, error: "costs_final" };
      } else {
        await tx.bookingCost.create({ data: { snapshotId: snapshot.id, ...data } });
      }
      return { ok: true };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, status: 409, error: "conflict" };
    }
    throw error;
  }
  if (!outcome.ok) return outcome;
  return { ok: true, commission: (await loadAdminBookingCommission(tripRequestId)) as AdminBookingCommission };
}
