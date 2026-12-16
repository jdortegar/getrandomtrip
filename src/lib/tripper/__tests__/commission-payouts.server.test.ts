import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

interface FakeItem {
  payoutId: string;
  snapshotId: string | null;
  tripRequestId: string;
  role: string;
  amountCents: number;
  isInitial: boolean;
}
interface FakePayout {
  id: string;
  tripperId: string | null;
  tripperName: string | null;
  sequence: number;
  payoutDate: Date;
  method: string;
  reference: string;
  totalCents: number;
  recordedById: string | null;
  recordedByName: string | null;
  createdAt: Date;
}

const state = vi.hoisted(() => ({
  trips: [] as Record<string, unknown>[],
  payouts: [] as unknown[],
  items: [] as unknown[],
  calls: [] as string[],
  chain: Promise.resolve() as Promise<unknown>,
  failCreateWith: null as null | Error,
}));
const users: Record<string, { name: string | null; email: string }> = {
  juana: { name: "Juana", email: "juana@x.com" },
  linus: { name: "Linus", email: "linus@x.com" },
  "admin-1": { name: "Admin Ana", email: "ana@x.com" },
};
const items = () => state.items as FakeItem[];
const payouts = () => state.payouts as FakePayout[];

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
  tripRequest: { findMany: vi.fn() },
  user: { findUnique: vi.fn(), findMany: vi.fn() },
  commissionPayout: { aggregate: vi.fn(), create: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import {
  loadAdminTripperPayouts,
  loadPayoutsOverview,
  recordCommissionPayout,
} from "../commission-payouts.server";

const final = new Date("2026-03-20T00:00:00.000Z");
function trip(id: string, over: { status?: string; refunded?: number; snapshot?: Record<string, unknown> | null } = {}) {
  const snapshot =
    over.snapshot === null
      ? null
      : {
          id: `s-${id}`,
          landingTripperId: "juana",
          landingTripperName: "Juana",
          landingRate: 0.15,
          linkedTripperId: "linus",
          linkedTripperName: "Linus",
          linkedRate: 0.02,
          referrerTripperId: null,
          referrerTripperName: null,
          referrerRate: null,
          stripeFeeStatus: "SETTLED",
          stripeFeeUsd: 30,
          costs: {
            passedOnTaxesUsd: 100,
            transportationUsd: 200,
            hotelUsd: 300,
            activitiesUsd: 50,
            extrasUsd: 20,
            stripeFeeManualUsd: null,
            finalizedAt: final,
          },
          ...over.snapshot,
        };
  return {
    id,
    userId: "buyer",
    status: over.status ?? "COMPLETED",
    paymentMode: "TOTAL",
    payment: { amount: 1500, status: "APPROVED", refundedAmount: over.refunded ?? 100, shares: [] },
    commissionSnapshot: snapshot,
  };
}
// charged 1500 - refunded 100 - taxes 100 = net 1300; margin 1300 - 570 - 30 = 700: Landing 15% = 105.00, Linked 2% of net = 26.00

const admin = { id: "admin-1" };
const request = (over: Record<string, unknown> = {}) => ({
  items: [{ tripRequestId: "t1", role: "LANDING" as const }],
  expectedTotalCents: 10500,
  method: "STRIPE" as const,
  reference: "po_1",
  payoutDate: new Date("2026-12-15T00:00:00.000Z"),
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  state.trips = [trip("t1")];
  state.payouts = [];
  state.items = [];
  state.calls = [];
  state.chain = Promise.resolve();
  state.failCreateWith = null;

  // A transaction that holds the Tripper row lock until it ends: transactions run one after the other.
  db.$transaction.mockImplementation((fn: (tx: typeof db) => Promise<unknown>) => {
    const run = state.chain.then(() => fn(db));
    state.chain = run.catch(() => undefined);
    return run;
  });
  db.$queryRaw.mockImplementation(async (_strings: unknown, id: string) => {
    state.calls.push("lock");
    return id in users ? [{ id }] : [];
  });
  db.tripRequest.findMany.mockImplementation(async () => {
    state.calls.push("read");
    return state.trips.map((t) => {
      const snap = t.commissionSnapshot as { id: string } | null;
      return snap
        ? {
            ...t,
            commissionSnapshot: {
              ...snap,
              payoutItems: items()
                .filter((i) => i.snapshotId === snap.id)
                .map((i) => ({
                  ...i,
                  payout: payouts().find((p) => p.id === i.payoutId),
                })),
            },
          }
        : t;
    });
  });
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => users[where.id] ?? null);
  db.user.findMany.mockImplementation(async ({ where }: { where: { id: { in: string[] } } }) =>
    where.id.in.filter((id) => users[id]).map((id) => ({ id, ...users[id] })),
  );
  db.commissionPayout.aggregate.mockImplementation(async ({ where }: { where: { tripperId: string } }) => ({
    _max: { sequence: Math.max(0, ...payouts().filter((p) => p.tripperId === where.tripperId).map((p) => p.sequence)) || null },
  }));
  db.commissionPayout.findMany.mockImplementation(async ({ where }: { where?: { tripperId?: string } } = {}) =>
    payouts()
      .filter((p) => !where?.tripperId || p.tripperId === where.tripperId)
      .map((p) => ({ ...p, items: items().filter((i) => i.payoutId === p.id) })),
  );
  db.commissionPayout.create.mockImplementation(async ({ data }: { data: Record<string, unknown> & { items: { create: Record<string, unknown>[] } } }) => {
    state.calls.push("create");
    if (state.failCreateWith) throw state.failCreateWith;
    const { items: nested, ...rest } = data;
    const id = `p${payouts().length + 1}`;
    const payout = { id, createdAt: new Date("2026-12-16T10:00:00.000Z"), ...rest } as unknown as FakePayout;
    payouts().push(payout);
    const created = nested.create.map((i) => ({ payoutId: id, ...i })) as unknown as FakeItem[];
    items().push(...created);
    return { ...payout, items: created };
  });
});

describe("recordCommissionPayout: what is paid", () => {
  it("records the payout with its items, the names copied and the first payment marked", async () => {
    const result = await recordCommissionPayout("juana", request(), admin);
    expect(result).toMatchObject({
      ok: true,
      payout: { sequence: 1, totalCents: 10500, method: "STRIPE", reference: "po_1", recordedByName: "Admin Ana" },
    });
    expect(payouts()[0]).toMatchObject({
      tripperId: "juana",
      tripperName: "Juana",
      recordedById: "admin-1",
      recordedByName: "Admin Ana",
      payoutDate: new Date("2026-12-15T00:00:00.000Z"),
    });
    expect(items()).toEqual([
      { payoutId: "p1", snapshotId: "s-t1", tripRequestId: "t1", role: "LANDING", amountCents: 10500, isInitial: true },
    ]);
  });

  it("pays only what the admin selected", async () => {
    state.trips = [trip("t1"), trip("t2")];
    const result = await recordCommissionPayout("juana", request(), admin);
    expect(result.ok).toBe(true);
    expect(items().map((i) => i.tripRequestId)).toEqual(["t1"]);
  });

  it("refuses a booking that is not payable: a first payment needs the PAYABLE state", async () => {
    state.trips = [trip("t1", { status: "CONFIRMED" })];
    expect(await recordCommissionPayout("juana", request(), admin)).toMatchObject({ ok: false, status: 409, error: "changed" });
    expect(payouts()).toHaveLength(0);
  });

  it("never pays a booking without a commission record", async () => {
    state.trips = [trip("t1", { snapshot: null })];
    expect(await recordCommissionPayout("juana", request(), admin)).toMatchObject({ ok: false, error: "changed" });
  });

  it("never pays a commission whose Tripper was deleted (no account)", async () => {
    state.trips = [trip("t1", { snapshot: { landingTripperId: null } })];
    expect(await recordCommissionPayout("juana", request(), admin)).toMatchObject({ ok: false, error: "changed" });
    expect(payouts()).toHaveLength(0);
  });

  it("pays each role of a booking separately, to the Tripper who holds it", async () => {
    const both = request({
      items: [
        { tripRequestId: "t1", role: "LANDING" },
        { tripRequestId: "t1", role: "LINKED" },
      ],
      expectedTotalCents: 10500,
    });
    expect(await recordCommissionPayout("juana", both, admin)).toMatchObject({ ok: false, error: "changed" });
    const linus = request({ items: [{ tripRequestId: "t1", role: "LINKED" }], expectedTotalCents: 2600 });
    expect(await recordCommissionPayout("linus", linus, admin)).toMatchObject({ ok: true, payout: { totalCents: 2600 } });
  });
});

describe("recordCommissionPayout: refunds after a payout", () => {
  async function payThenRefund(refunded: number, status = "COMPLETED") {
    expect((await recordCommissionPayout("juana", request(), admin)).ok).toBe(true);
    state.trips = [trip("t1", { refunded, status })];
    // refunded 600 -> net 800, margin 200, Landing 30.00: the 105.00 paid is 75.00 too much
  }

  it("deducts the difference from the next payout and always includes it", async () => {
    await payThenRefund(600);
    state.trips.push(trip("t2"));
    const next = request({ items: [{ tripRequestId: "t2", role: "LANDING" }], expectedTotalCents: 10500 - 7500 });
    const result = await recordCommissionPayout("juana", next, admin);
    expect(result).toMatchObject({ ok: true, payout: { sequence: 2, totalCents: 3000 } });
    expect(items().slice(1)).toEqual([
      { payoutId: "p2", snapshotId: "s-t2", tripRequestId: "t2", role: "LANDING", amountCents: 10500, isInitial: true },
      { payoutId: "p2", snapshotId: "s-t1", tripRequestId: "t1", role: "LANDING", amountCents: -7500, isInitial: false },
    ]);
  });

  it("applies the deduction even when the refunded trip is cancelled by then", async () => {
    await payThenRefund(1500, "CANCELLED");
    state.trips.push(trip("t2"), trip("t3"));
    // t2 and t3 pay 210.00; the cancelled, fully refunded t1 takes back the 105.00 paid
    const next = request({
      items: [
        { tripRequestId: "t2", role: "LANDING" },
        { tripRequestId: "t3", role: "LANDING" },
      ],
      expectedTotalCents: 10500,
    });
    expect(await recordCommissionPayout("juana", next, admin)).toMatchObject({ ok: true, payout: { totalCents: 10500 } });
    expect(items().find((i) => i.tripRequestId === "t1" && i.amountCents < 0)).toMatchObject({ amountCents: -10500, isInitial: false });
  });

  it("refuses a payout that deductions leave at 0 or less, and carries the balance over", async () => {
    await payThenRefund(1000);
    state.trips.push(trip("t2"));
    const next = request({ items: [{ tripRequestId: "t2", role: "LANDING" }], expectedTotalCents: 10500 - 10500 + 0 });
    const result = await recordCommissionPayout("juana", next, admin);
    expect(result).toMatchObject({ ok: false, status: 422, error: "not_positive" });
    expect(payouts()).toHaveLength(1);
    const detail = await loadAdminTripperPayouts("juana");
    expect(detail?.deductionsCents).toBe(10500);
    expect(detail?.lines.find((l) => l.kind === "DEDUCTION")).toMatchObject({ required: true, owedCents: -10500 });
  });

  it("a deduction already recorded is not taken again", async () => {
    await payThenRefund(600);
    state.trips.push(trip("t2"));
    const next = request({ items: [{ tripRequestId: "t2", role: "LANDING" }], expectedTotalCents: 3000 });
    expect((await recordCommissionPayout("juana", next, admin)).ok).toBe(true);
    const detail = await loadAdminTripperPayouts("juana");
    expect(detail?.deductionsCents).toBe(0);
    expect(detail?.lines).toEqual([]);
  });

  it("a paid commission is never offered as a first payment again", async () => {
    expect((await recordCommissionPayout("juana", request(), admin)).ok).toBe(true);
    const detail = await loadAdminTripperPayouts("juana");
    expect(detail?.lines).toEqual([]);
    expect(detail?.payableCents).toBe(0);
  });
});

describe("recordCommissionPayout: never paid twice", () => {
  it("takes the Tripper row lock before reading anything, and recomputes inside the transaction", async () => {
    await recordCommissionPayout("juana", request(), admin);
    expect(state.calls.slice(0, 2)).toEqual(["lock", "read"]);
    expect(state.calls.indexOf("create")).toBeGreaterThan(state.calls.indexOf("read"));
    expect(db.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FOR UPDATE/);
    expect(db.$queryRaw.mock.calls[0][1]).toBe("juana");
  });

  it("two admins clicking at once record one payout", async () => {
    const [a, b] = await Promise.all([
      recordCommissionPayout("juana", request(), admin),
      recordCommissionPayout("juana", request(), { id: "admin-2" }),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(payouts()).toHaveLength(1);
    expect(items()).toHaveLength(1);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ status: 409, error: "changed" });
  });

  it("a double click records one payout", async () => {
    const results = await Promise.all([recordCommissionPayout("juana", request(), admin), recordCommissionPayout("juana", request(), admin)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(payouts()).toHaveLength(1);
  });

  it("refuses with a clear error when the total changed since the admin looked, and writes nothing", async () => {
    const result = await recordCommissionPayout("juana", request({ expectedTotalCents: 9999 }), admin);
    expect(result).toMatchObject({ ok: false, status: 409, error: "changed" });
    expect(payouts()).toHaveLength(0);
  });

  it("maps the database constraint to the same refusal when a race slips past", async () => {
    state.failCreateWith = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x" });
    expect(await recordCommissionPayout("juana", request(), admin)).toMatchObject({ ok: false, status: 409, error: "changed" });
  });

  it("does not hide other database errors", async () => {
    state.failCreateWith = new Error("db down");
    await expect(recordCommissionPayout("juana", request(), admin)).rejects.toThrow("db down");
  });

  it("refuses a Tripper that does not exist", async () => {
    expect(await recordCommissionPayout("ghost", request(), admin)).toMatchObject({ ok: false, status: 404, error: "tripper_not_found" });
  });
});

describe("admin views", () => {
  it("lists each Tripper with payable total, deductions and balance, and counts commissions with no account", async () => {
    state.trips = [trip("t1"), trip("t2", { snapshot: { landingTripperId: null } })];
    const overview = await loadPayoutsOverview();
    expect(overview.trippers).toEqual([
      expect.objectContaining({ tripperId: "juana", name: "Juana", payableCents: 10500, deductionsCents: 0, balanceCents: 10500, paidCents: 0, payoutCount: 0 }),
      expect.objectContaining({ tripperId: "linus", name: "Linus", payableCents: 5200, balanceCents: 5200 }),
    ]);
    expect(overview.noAccount).toEqual({ count: 1, totalCents: 10500 });
  });

  it("never lists a booking without a commission record", async () => {
    state.trips = [trip("t1", { snapshot: null })];
    expect(await loadPayoutsOverview()).toEqual({ trippers: [], noAccount: { count: 0, totalCents: 0 } });
  });

  it("shows paid totals and past payouts of the Tripper", async () => {
    await recordCommissionPayout("juana", request(), admin);
    const detail = await loadAdminTripperPayouts("juana");
    expect(detail?.payouts).toEqual([
      expect.objectContaining({ sequence: 1, totalCents: 10500, reference: "po_1", recordedByName: "Admin Ana", items: [{ tripRequestId: "t1", role: "LANDING", amountCents: 10500 }] }),
    ]);
    const overview = await loadPayoutsOverview();
    expect(overview.trippers.find((t) => t.tripperId === "juana")).toMatchObject({ paidCents: 10500, payoutCount: 1, lastPayoutDate: "2026-12-15T00:00:00.000Z" });
  });

  it("returns null for a Tripper that does not exist", async () => {
    expect(await loadAdminTripperPayouts("ghost")).toBeNull();
  });
});
