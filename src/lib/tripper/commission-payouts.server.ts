import { Prisma, type CommissionPayoutRole } from "@prisma/client";
import type {
  AdminPayoutLine,
  AdminPayoutRecord,
  AdminPayoutsOverview,
  AdminPayoutTripperRow,
  AdminTripperPayouts,
} from "@/lib/admin/types";
import { prisma } from "@/lib/prisma";
import { computeBookingFacts, TRIP_SELECT, type TripFacts } from "./commission-facts.server";
import { settleCommission, type CommissionSettlement } from "./commission-payout";
import type { PayoutRequest } from "./commission-payout-request";
import { lockTrippers } from "./payout-lock.server";

/**
 * Commission payouts: the app only RECORDS a transfer an admin already made
 * through Stripe or Mercury. It never moves money and never calls Stripe here.
 *
 * What is owed for a booking snapshot and role is whatever `computeBookingFacts`
 * gives now (whole cents) minus the items already recorded for it
 * ({@link settleCommission}). Admin screens, the Tripper page and the payout
 * itself all read it through {@link loadLines}, so they cannot disagree.
 */

const PAYOUT_TRIP_SELECT = { ...TRIP_SELECT, id: true } satisfies Prisma.TripRequestSelect;
type PayoutTrip = Prisma.TripRequestGetPayload<{ select: typeof PAYOUT_TRIP_SELECT }>;

type Client = Prisma.TransactionClient | typeof prisma;

interface Line {
  tripRequestId: string;
  snapshotId: string;
  role: CommissionPayoutRole;
  /** Null when the Tripper's account was deleted: there is nobody to pay. */
  tripperId: string | null;
  tripperName: string | null;
  tripStatus: string;
  rate: number;
  commissionCents: number;
  settlement: CommissionSettlement;
}

/** One line per Tripper role of every booking that has a commission record. Bookings without one never appear. */
function linesOf(trip: PayoutTrip): Line[] {
  const snapshot = trip.commissionSnapshot;
  if (!snapshot) return [];
  const { result } = computeBookingFacts(trip, snapshot);
  const names = { LANDING: snapshot.landingTripperName, LINKED: snapshot.linkedTripperName, REFERRER: snapshot.referrerTripperName };
  return result.beneficiaries.map((b) => ({
    tripRequestId: trip.id,
    snapshotId: snapshot.id,
    role: b.role,
    tripperId: b.tripperId,
    tripperName: names[b.role] ?? null,
    tripStatus: trip.status,
    rate: b.rate,
    commissionCents: b.amountCents ?? 0,
    settlement: settleCommission({
      amountCents: b.amountCents,
      state: b.state,
      paidCents: (snapshot.payoutItems ?? []).filter((i) => i.role === b.role).map((i) => i.amountCents),
    }),
  }));
}

const loadLines = async (client: Client, where: Prisma.TripRequestWhereInput): Promise<Line[]> =>
  (await client.tripRequest.findMany({ where, select: PAYOUT_TRIP_SELECT })).flatMap(linesOf);

const forTripper = (tripperId: string): Prisma.TripRequestWhereInput => ({
  commissionSnapshot: {
    OR: [{ landingTripperId: tripperId }, { linkedTripperId: tripperId }, { referrerTripperId: tripperId }],
  },
});

const isOwed = (line: Line) => line.settlement.kind === "FIRST" || line.settlement.kind === "ADJUSTMENT" || line.settlement.kind === "DEDUCTION";
const mine = (lines: Line[], tripperId: string) => lines.filter((l) => l.tripperId === tripperId && isOwed(l));
const sum = (lines: Line[], pick: (l: Line) => number) => lines.reduce((total, l) => total + pick(l), 0);
const payableOf = (lines: Line[]) => sum(lines, (l) => (l.settlement.owedCents > 0 ? l.settlement.owedCents : 0));
const deductionsOf = (lines: Line[]) => sum(lines, (l) => (l.settlement.owedCents < 0 ? -l.settlement.owedCents : 0));

const keyOf = (l: { tripRequestId: string; role: string }) => `${l.tripRequestId}:${l.role}`;

function toAdminLine(line: Line): AdminPayoutLine {
  return {
    tripRequestId: line.tripRequestId,
    role: line.role,
    kind: line.settlement.kind as AdminPayoutLine["kind"],
    tripStatus: line.tripStatus,
    rate: line.rate,
    commissionCents: line.commissionCents,
    paidCents: line.settlement.paidCents,
    owedCents: line.settlement.owedCents,
    required: line.settlement.owedCents < 0,
  };
}

interface PayoutRow {
  id: string;
  sequence: number;
  payoutDate: Date;
  method: string;
  reference: string;
  totalCents: number;
  recordedByName: string | null;
  createdAt: Date;
  items: { tripRequestId: string; role: string; amountCents: number }[];
}

const toRecord = (row: PayoutRow): AdminPayoutRecord => ({
  id: row.id,
  sequence: row.sequence,
  payoutDate: row.payoutDate.toISOString(),
  method: row.method as AdminPayoutRecord["method"],
  reference: row.reference,
  totalCents: row.totalCents,
  recordedByName: row.recordedByName,
  createdAt: row.createdAt.toISOString(),
  items: row.items.map((i) => ({ tripRequestId: i.tripRequestId, role: i.role as AdminPayoutRecord["items"][number]["role"], amountCents: i.amountCents })),
});

/** Every Tripper with something to pay, to deduct or already paid, plus what has nobody to pay. */
export async function loadPayoutsOverview(): Promise<AdminPayoutsOverview> {
  const lines = await loadLines(prisma, {
    commissionSnapshot: {
      OR: [
        { landingTripperId: { not: null } },
        { linkedTripperId: { not: null } },
        { referrerTripperId: { not: null } },
        { payoutItems: { some: {} } },
      ],
    },
  });
  const payouts = await prisma.commissionPayout.findMany({
    select: { tripperId: true, payoutDate: true, totalCents: true },
  });

  const ids = new Set<string>();
  for (const l of lines) if (l.tripperId && isOwed(l)) ids.add(l.tripperId);
  for (const p of payouts) if (p.tripperId) ids.add(p.tripperId);
  const users = ids.size
    ? await prisma.user.findMany({ where: { id: { in: [...ids] } }, select: { id: true, name: true } })
    : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  const trippers: AdminPayoutTripperRow[] = [...ids].map((tripperId) => {
    const own = mine(lines, tripperId);
    const done = payouts.filter((p) => p.tripperId === tripperId);
    const payableCents = payableOf(own);
    const deductionsCents = deductionsOf(own);
    const last = done.reduce<Date | null>((a, p) => (a === null || p.payoutDate > a ? p.payoutDate : a), null);
    return {
      tripperId,
      name: nameOf.get(tripperId) ?? lines.find((l) => l.tripperId === tripperId)?.tripperName ?? tripperId,
      payableCents,
      deductionsCents,
      balanceCents: payableCents - deductionsCents,
      paidCents: done.reduce((total, p) => total + p.totalCents, 0),
      payoutCount: done.length,
      lastPayoutDate: last?.toISOString() ?? null,
    };
  });
  trippers.sort((a, b) => b.balanceCents - a.balanceCents || a.name.localeCompare(b.name));

  // A commission whose Tripper was deleted is never paid; the admin only needs to know it exists.
  const orphans = lines.filter((l) => l.tripperId === null && l.settlement.kind === "FIRST");
  return { trippers, noAccount: { count: orphans.length, totalCents: sum(orphans, (l) => l.settlement.owedCents) } };
}

/** One Tripper's payable lines, deductions and past payouts. Null when the account does not exist. */
export async function loadAdminTripperPayouts(tripperId: string): Promise<AdminTripperPayouts | null> {
  const user = await prisma.user.findUnique({ where: { id: tripperId }, select: { id: true, name: true, email: true } });
  if (!user) return null;
  const own = mine(await loadLines(prisma, forTripper(tripperId)), tripperId);
  const payouts = await prisma.commissionPayout.findMany({
    where: { tripperId },
    orderBy: { sequence: "desc" },
    include: { items: true },
  });
  const payableCents = payableOf(own);
  const deductionsCents = deductionsOf(own);
  return {
    tripper: { id: user.id, name: user.name ?? user.email, email: user.email },
    payableCents,
    deductionsCents,
    balanceCents: payableCents - deductionsCents,
    lines: own.map(toAdminLine),
    payouts: payouts.map(toRecord),
  };
}

export type RecordPayoutResult =
  | { ok: true; payout: AdminPayoutRecord }
  | { ok: false; status: 404 | 409 | 422; error: "tripper_not_found" | "changed" | "not_positive" };

const refuse = (status: 404 | 409 | 422, error: "tripper_not_found" | "changed" | "not_positive"): RecordPayoutResult => ({ ok: false, status, error });

/**
 * Records a payout, once.
 *
 * One transaction: lock the Tripper row (FOR UPDATE), recompute every amount
 * from the live data, and compare with the total the admin saw. Two admins, or
 * a double click, queue on the lock; the second one finds the first payout's
 * items, sees a different total and is refused. Two database constraints back
 * this up: one first-payment item per snapshot and role, and one sequence number
 * per Tripper.
 *
 * Chosen: the commissions the admin selected that are still owed (first payments
 * and adjustments in the Tripper's favor). Always added: every outstanding deduction.
 */
export async function recordCommissionPayout(
  tripperId: string,
  request: PayoutRequest,
  admin: { id: string },
): Promise<RecordPayoutResult> {
  try {
    return await prisma.$transaction(
      async (tx): Promise<RecordPayoutResult> => {
        if ((await lockTrippers(tx, [tripperId])).length === 0) return refuse(404, "tripper_not_found");

        const owed = mine(await loadLines(tx, forTripper(tripperId)), tripperId);
        const byKey = new Map(owed.map((l) => [keyOf(l), l]));
        const chosen: Line[] = [];
        for (const pick of request.items) {
          const line = byKey.get(keyOf(pick));
          // Not payable any more (or never was, or not this Tripper's): the admin's view is stale.
          if (!line || line.settlement.owedCents <= 0) return refuse(409, "changed");
          chosen.push(line);
        }
        const deductions = owed.filter((l) => l.settlement.owedCents < 0);
        const lines = [...chosen, ...deductions];
        const total = sum(lines, (l) => l.settlement.owedCents);

        if (total !== request.expectedTotalCents) return refuse(409, "changed");
        if (total <= 0) return refuse(422, "not_positive");

        const [tripper, recorder, last] = await Promise.all([
          tx.user.findUnique({ where: { id: tripperId }, select: { name: true } }),
          tx.user.findUnique({ where: { id: admin.id }, select: { name: true } }),
          tx.commissionPayout.aggregate({ where: { tripperId }, _max: { sequence: true } }),
        ]);
        const created = await tx.commissionPayout.create({
          data: {
            tripperId,
            tripperName: tripper?.name ?? null,
            sequence: (last._max.sequence ?? 0) + 1,
            payoutDate: request.payoutDate,
            method: request.method,
            reference: request.reference,
            totalCents: total,
            recordedById: admin.id,
            recordedByName: recorder?.name ?? null,
            items: {
              create: lines.map((l) => ({
                snapshotId: l.snapshotId,
                tripRequestId: l.tripRequestId,
                role: l.role,
                amountCents: l.settlement.owedCents,
                isInitial: l.settlement.kind === "FIRST",
              })),
            },
          },
          include: { items: true },
        });
        return { ok: true, payout: toRecord(created) };
      },
      { timeout: 20_000, maxWait: 10_000 },
    );
  } catch (error) {
    // The constraints caught what the lock should already have prevented: same refusal, nothing written.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return refuse(409, "changed");
    throw error;
  }
}
