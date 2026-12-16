import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as string[]);
const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
  commissionPayoutItem: { count: vi.fn() },
  tripRequest: { findUnique: vi.fn() },
  bookingCost: { create: vi.fn(), updateMany: vi.fn() },
  user: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { loadAdminBookingCommission, saveBookingCosts } from "../booking-commission.server";
import { parseCostsRequest } from "../booking-costs";

const costsRow = (over: Record<string, unknown> = {}) => ({
  id: "c1", passedOnTaxesUsd: 100, transportationUsd: 300, hotelUsd: 300, activitiesUsd: 100, extrasUsd: 30,
  stripeFeeManualUsd: null, internalNotes: "secret note", finalizedAt: null, finalizedById: null, finalizedByName: null,
  ...over,
});
const trip = (over: Record<string, unknown> = {}, snap: Record<string, unknown> = {}) => ({
  userId: "buyer", status: "CONFIRMED", paymentMode: "TOTAL",
  payment: { amount: 1100, status: "APPROVED", refundedAmount: 0, shares: [] },
  commissionSnapshot: {
    id: "s1", landingTripperId: "pedro", landingTripperName: "Pedro", landingRate: 0.15,
    linkedTripperId: "juana", linkedTripperName: "Juana", linkedRate: 0.02,
    stripeFeeStatus: "SETTLED", stripeFeeUsd: 20, costs: costsRow({ finalizedAt: new Date("2026-12-16T10:00:00Z"), finalizedByName: "Ana" }),
    ...snap,
  },
  ...over,
});
const admin = { id: "admin1" };

beforeEach(() => {
  vi.resetAllMocks();
  calls.length = 0;
  db.user.findUnique.mockResolvedValue({ name: "Ana" });
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));
  db.$queryRaw.mockImplementation(async (_s: unknown, id: string) => {
    calls.push(`lock:${id}`);
    return [{ id }];
  });
  db.commissionPayoutItem.count.mockImplementation(async () => {
    calls.push("count");
    return 0;
  });
});

describe("loadAdminBookingCommission", () => {
  it("computes the commissions from the stored facts, in USD", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip());
    const r = await loadAdminBookingCommission("t1");
    expect(r).toMatchObject({ state: "CALCULATED", netSalesUsd: 1000, marginUsd: 250, amountChargedUsd: 1100, refundsUsd: 0 });
    expect(r?.beneficiaries.map((b) => [b.role, b.amountUsd])).toEqual([["LANDING", 37.5], ["LINKED", 20]]);
    expect(r?.costs).toMatchObject({ final: true, finalizedByName: "Ana", internalNotes: "secret note" });
  });

  it("lists the referrer as a third beneficiary, with their name, on margin", async () => {
    db.tripRequest.findUnique.mockResolvedValue(
      trip({}, { referrerTripperId: "rosa", referrerTripperName: "Rosa", referrerRate: 0.05 }),
    );
    const r = await loadAdminBookingCommission("t1");
    expect(r?.beneficiaries.map((b) => [b.role, b.tripperName, b.baseKind, b.amountUsd])).toEqual([
      ["LANDING", "Pedro", "MARGIN", 37.5],
      ["LINKED", "Juana", "NET_SALES", 20],
      ["REFERRER", "Rosa", "MARGIN", 12.5],
    ]);
  });

  it("tells the admin when a commission of the booking was paid out", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip());
    expect((await loadAdminBookingCommission("t1"))?.commissionPaid).toBe(false);
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { payoutItems: [{ role: "LANDING", amountCents: 3750, isInitial: true, payout: {} }] }));
    expect((await loadAdminBookingCommission("t1"))?.commissionPaid).toBe(true);
  });

  it("returns null for a booking with no snapshot (paid before the system)", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { id: undefined }) && { ...trip(), commissionSnapshot: null });
    expect(await loadAdminBookingCommission("t1")).toBeNull();
  });

  it("is pending with empty costs when nothing was saved yet", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: null }));
    const r = await loadAdminBookingCommission("t1");
    expect(r?.state).toBe("PENDING_CALCULATION");
    expect(r?.costs).toMatchObject({ hotelUsd: null, final: false });
  });

  it("waits on an unknown Stripe fee until Stripe reports it or an admin types it", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { stripeFeeStatus: "PENDING", stripeFeeUsd: null }));
    expect((await loadAdminBookingCommission("t1"))?.state).toBe("PENDING_CALCULATION");

    // A remainder that is never paid leaves the fee PENDING for good: the typed fee unblocks it.
    db.tripRequest.findUnique.mockResolvedValue(
      trip({}, { stripeFeeStatus: "PENDING", stripeFeeUsd: null, costs: costsRow({ stripeFeeManualUsd: 20, finalizedAt: new Date() }) }),
    );
    expect(await loadAdminBookingCommission("t1")).toMatchObject({ state: "CALCULATED", marginUsd: 250 });

    db.tripRequest.findUnique.mockResolvedValue(trip({}, { stripeFeeStatus: "UNSUPPORTED_CURRENCY", stripeFeeUsd: null }));
    expect((await loadAdminBookingCommission("t1"))?.state).toBe("PENDING_CALCULATION");

    db.tripRequest.findUnique.mockResolvedValue(
      trip({}, { stripeFeeStatus: "UNSUPPORTED_CURRENCY", stripeFeeUsd: null, costs: costsRow({ stripeFeeManualUsd: 20, finalizedAt: new Date() }) }),
    );
    expect(await loadAdminBookingCommission("t1")).toMatchObject({ state: "CALCULATED", marginUsd: 250 });
  });

  it("a manual fee is ignored when Stripe reported the fee", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: costsRow({ stripeFeeManualUsd: 999, finalizedAt: new Date() }) }));
    expect((await loadAdminBookingCommission("t1"))?.marginUsd).toBe(250);
  });

  it("is payable once the trip is COMPLETED", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({ status: "COMPLETED" }));
    expect((await loadAdminBookingCommission("t1"))?.state).toBe("PAYABLE");
  });

  it("with split payments the base is the total collected across the shares, and refunds reduce it", async () => {
    db.tripRequest.findUnique.mockResolvedValue(
      trip({
        paymentMode: "INDIVIDUAL",
        payment: {
          amount: 5000, status: "APPROVED", refundedAmount: 50,
          shares: [{ amount: 600, status: "APPROVED", kind: "SHARE" }, { amount: 400, status: "APPROVED", kind: "SHARE" }, { amount: 100, status: "APPROVED", kind: "TOP_UP" }, { amount: 700, status: "PENDING", kind: "SHARE" }],
        },
      }),
    );
    expect(await loadAdminBookingCommission("t1")).toMatchObject({ amountChargedUsd: 1100, refundsUsd: 50, netSalesUsd: 950 });
  });
});

describe("saveBookingCosts", () => {
  const parsed = (body: unknown) => {
    const p = parseCostsRequest(body);
    if (!p.ok) throw new Error("bad test body");
    return p;
  };

  it("404s a booking with no commission record, and writes nothing", async () => {
    db.tripRequest.findUnique.mockResolvedValue({ ...trip(), commissionSnapshot: null });
    const r = await saveBookingCosts("t1", parsed({ hotelUsd: 1 }), admin);
    expect(r).toMatchObject({ ok: false, status: 404, error: "no_commission_record" });
    expect(db.bookingCost.create).not.toHaveBeenCalled();
  });

  it("creates the cost row on the first partial save", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: null }));
    db.bookingCost.create.mockResolvedValue({});
    const r = await saveBookingCosts("t1", parsed({ hotelUsd: 50 }), admin);
    expect(r.ok).toBe(true);
    expect(db.bookingCost.create).toHaveBeenCalledWith({ data: { snapshotId: "s1", hotelUsd: 50 } });
  });

  it("updates only while the costs are not final", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: costsRow() }));
    db.bookingCost.updateMany.mockResolvedValue({ count: 1 });
    expect((await saveBookingCosts("t1", parsed({ hotelUsd: 5 }), admin)).ok).toBe(true);
    expect(db.bookingCost.updateMany).toHaveBeenCalledWith({ where: { id: "c1", finalizedAt: null }, data: { hotelUsd: 5 } });
  });

  it("rejects edits to final costs until an admin reopens them", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip());
    const r = await saveBookingCosts("t1", parsed({ hotelUsd: 5 }), admin);
    expect(r).toMatchObject({ ok: false, status: 409, error: "costs_final" });
    expect(db.bookingCost.updateMany).not.toHaveBeenCalled();
  });

  it("reopens final costs, clearing who finalized and when but keeping the amounts", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip());
    db.bookingCost.updateMany.mockResolvedValue({ count: 1 });
    expect((await saveBookingCosts("t1", parsed({ action: "reopen" }), admin)).ok).toBe(true);
    expect(db.bookingCost.updateMany).toHaveBeenCalledWith({
      where: { id: "c1", finalizedAt: { not: null } },
      data: { finalizedAt: null, finalizedById: null, finalizedByName: null },
    });
  });

  it("finalizes only when the taxes and the four costs are entered, 0 included", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: costsRow({ hotelUsd: null }) }));
    const r = await saveBookingCosts("t1", parsed({ action: "finalize" }), admin);
    expect(r).toMatchObject({ ok: false, status: 422, error: "missing_costs", fields: ["hotelUsd"] });

    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: costsRow({ hotelUsd: null }) }));
    db.bookingCost.updateMany.mockResolvedValue({ count: 1 });
    // the same request may supply the missing amount
    expect((await saveBookingCosts("t1", parsed({ action: "finalize", hotelUsd: 0 }), admin)).ok).toBe(true);
    const call = db.bookingCost.updateMany.mock.calls[0][0];
    expect(call.data).toMatchObject({ hotelUsd: 0, finalizedById: "admin1", finalizedByName: "Ana" });
    expect(call.data.finalizedAt).toBeInstanceOf(Date);
  });

  it("accepts a manual fee only while Stripe has not reported it in USD", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: null }));
    expect(await saveBookingCosts("t1", parsed({ stripeFeeManualUsd: 3 }), admin)).toMatchObject({ ok: false, status: 409, error: "fee_not_editable" });

    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: null, stripeFeeStatus: "PENDING", stripeFeeUsd: null }));
    db.bookingCost.create.mockResolvedValue({});
    expect((await saveBookingCosts("t1", parsed({ stripeFeeManualUsd: 3 }), admin)).ok).toBe(true);

    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: null, stripeFeeStatus: "UNSUPPORTED_CURRENCY", stripeFeeUsd: null }));
    db.bookingCost.create.mockResolvedValue({});
    expect((await saveBookingCosts("t1", parsed({ stripeFeeManualUsd: 3 }), admin)).ok).toBe(true);
  });

  it("answers 409 when a concurrent finalize wins the race", async () => {
    db.tripRequest.findUnique.mockResolvedValue(trip({}, { costs: costsRow() }));
    db.bookingCost.updateMany.mockResolvedValue({ count: 0 });
    expect(await saveBookingCosts("t1", parsed({ hotelUsd: 5 }), admin)).toMatchObject({ ok: false, status: 409, error: "costs_final" });
  });

  describe("once a commission of the booking was paid out", () => {
    it.each([
      ["reopen", { action: "reopen" }],
      ["edit", { hotelUsd: 5 }],
      ["finalize", { action: "finalize" }],
    ])("refuses to %s, inside the write, and changes nothing", async (_name, body) => {
      db.tripRequest.findUnique.mockResolvedValue(trip());
      db.commissionPayoutItem.count.mockResolvedValue(1);
      const r = await saveBookingCosts("t1", parsed(body), admin);
      expect(r).toMatchObject({ ok: false, status: 409, error: "commission_paid" });
      expect(db.bookingCost.updateMany).not.toHaveBeenCalled();
      expect(db.bookingCost.create).not.toHaveBeenCalled();
    });

    it("locks every Tripper of the booking, in id order, before checking and writing (the payout lock order)", async () => {
      db.tripRequest.findUnique.mockResolvedValue(trip({}, { referrerTripperId: "ana", costs: costsRow() }));
      db.bookingCost.updateMany.mockResolvedValue({ count: 1 });
      await saveBookingCosts("t1", parsed({ hotelUsd: 5 }), admin);
      expect(calls).toEqual(["lock:ana", "lock:juana", "lock:pedro", "count"]);
      expect(db.commissionPayoutItem.count).toHaveBeenCalledWith({ where: { snapshotId: "s1" } });
      expect(db.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FOR UPDATE/);
    });
  });
});
