import { beforeEach, describe, expect, it, vi } from "vitest";

type Snapshot = Record<string, unknown> & { id: string; manualSetAt: Date | null; costs: { finalizedAt: Date | null } | null };
const state = vi.hoisted(() => ({
  trip: null as null | Record<string, unknown>,
  snapshot: null as null | Record<string, unknown>,
  tripper: null as null | Record<string, unknown>,
  inTx: false,
  syncedInTx: false,
}));
const calls = vi.hoisted(() => [] as string[]);
const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  commissionPayoutItem: { count: vi.fn() },
  tripRequest: { findUnique: vi.fn() },
  user: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
  bookingCommissionSnapshot: { createMany: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const sync = vi.hoisted(() => vi.fn());
vi.mock("@/lib/payments/refund-sync.server", () => ({ syncRefundsForIntent: sync }));
const fee = vi.hoisted(() => vi.fn());
vi.mock("@/lib/payments/stripe-fee.server", () => ({ fillStripeFee: fee }));

import {
  loadManualLandingState,
  retryManualRefundSync,
  setManualLandingTripper,
} from "../manual-landing.server";

const paidTrip = (over: Record<string, unknown> = {}) => ({
  status: "CONFIRMED",
  paymentMode: "TOTAL",
  topUpDeadline: null,
  payment: {
    provider: "stripe", status: "APPROVED", amount: 1136, refundedAmount: 0,
    stripePaymentIntentId: "pi_1", providerPaymentId: null, shares: [],
  },
  commissionSnapshot: null,
  ...over,
});
const juana = { id: "juana", name: "Juana", tripperSlug: "juana", commission: null };
const admin = { id: "admin-1" };
const manualSnapshot = (over: Record<string, unknown> = {}): Snapshot => ({
  id: "snap", manualSetAt: new Date("2026-12-16"), refundsConfirmedAt: new Date("2026-12-16"), costs: null, ...over,
}) as Snapshot;

beforeEach(() => {
  vi.resetAllMocks();
  state.inTx = false;
  state.syncedInTx = false;
  calls.length = 0;
  state.trip = paidTrip();
  db.$queryRaw.mockImplementation(async (_s: unknown, id: string) => {
    calls.push(`lock:${id}`);
    return [{ id }];
  });
  db.commissionPayoutItem.count.mockImplementation(async () => {
    calls.push("count");
    return 0;
  });
  db.tripRequest.findUnique.mockImplementation(async () => state.trip);
  db.user.findFirst.mockResolvedValue(juana);
  db.user.findUnique.mockResolvedValue({ name: "Admin Ana" });
  db.bookingCommissionSnapshot.createMany.mockResolvedValue({ count: 1 });
  db.bookingCommissionSnapshot.updateMany.mockResolvedValue({ count: 1 });
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => {
    state.inTx = true;
    try {
      return await fn(db);
    } finally {
      state.inTx = false;
    }
  });
  sync.mockImplementation(async () => {
    if (state.inTx) state.syncedInTx = true;
    return "recorded";
  });
  fee.mockResolvedValue(undefined);
});

const created = () => db.bookingCommissionSnapshot.createMany.mock.calls[0][0] as { data: Record<string, unknown>[]; skipDuplicates: boolean };

describe("setManualLandingTripper: creating the record", () => {
  it("records only the Landing Tripper at their current rate, marked as set by hand by this admin", async () => {
    const result = await setManualLandingTripper("trip", "juana", admin);
    expect(result).toEqual({ ok: true, refundsConfirmed: true });
    expect(created().skipDuplicates).toBe(true);
    expect(created().data[0]).toMatchObject({
      tripRequestId: "trip",
      landingTripperId: "juana", landingTripperName: "Juana", landingTripperSlug: "juana",
      landingRate: 0.15, // never set = the default, through effectiveCommission
      manualSetById: "admin-1", manualSetByName: "Admin Ana",
    });
    expect(created().data[0].manualSetAt).toBeInstanceOf(Date);
    // The 2% did not exist when this booking was paid.
    expect(created().data[0]).not.toHaveProperty("linkedTripperId");
    expect(created().data[0]).not.toHaveProperty("linkedRate");
  });

  it("keeps an explicit negotiated rate, including 0", async () => {
    db.user.findFirst.mockResolvedValue({ ...juana, commission: 0 });
    await setManualLandingTripper("trip", "juana", admin);
    expect(created().data[0]).toMatchObject({ landingRate: 0 });
  });

  it("only offers active Trippers", async () => {
    await setManualLandingTripper("trip", "juana", admin);
    expect(db.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "juana", roles: { has: "TRIPPER" }, isActive: true, deactivatedAt: null },
    }));
  });

  it("an unknown or inactive Tripper is refused and nothing is written", async () => {
    db.user.findFirst.mockResolvedValue(null);
    expect(await setManualLandingTripper("trip", "ghost", admin)).toEqual({ ok: false, status: 422, error: "tripper_not_found" });
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
  });

  it("a paid booking's Stripe fee stays pending for the hourly job, and is tried right away", async () => {
    await setManualLandingTripper("trip", "juana", admin);
    expect(created().data[0]).not.toHaveProperty("stripeFeeStatus");
    expect(fee).toHaveBeenCalledWith("trip");
  });

  it("a free booking has a Stripe fee of 0", async () => {
    state.trip = paidTrip({ payment: { ...paidTrip().payment, provider: "complimentary", amount: 0, stripePaymentIntentId: null } });
    await setManualLandingTripper("trip", "juana", admin);
    expect(created().data[0]).toMatchObject({ stripeFeeUsd: 0, stripeFeeStatus: "SETTLED" });
    expect(sync).not.toHaveBeenCalled();
  });

  it("with no Stripe id at all the fee is typed by hand, through the existing manual fee field", async () => {
    state.trip = paidTrip({ payment: { ...paidTrip().payment, stripePaymentIntentId: null, providerPaymentId: null } });
    await setManualLandingTripper("trip", "juana", admin);
    expect(created().data[0]).toMatchObject({ stripeFeeStatus: "UNSUPPORTED_CURRENCY" });
    expect(fee).not.toHaveBeenCalled();
  });

  it("an older payment keeps working through providerPaymentId", async () => {
    state.trip = paidTrip({ payment: { ...paidTrip().payment, stripePaymentIntentId: null, providerPaymentId: "pi_old" } });
    await setManualLandingTripper("trip", "juana", admin);
    expect(created().data[0]).not.toHaveProperty("stripeFeeStatus");
    expect(sync).toHaveBeenCalledWith("pi_old");
  });

  it.each([
    ["a draft", { status: "DRAFT" }, "not_paid"],
    ["an unpaid trip", { status: "PENDING_PAYMENT" }, "not_paid"],
    ["a cancelled trip", { status: "CANCELLED" }, "not_paid"],
    ["a trip still collecting", { status: "COLLECTING" }, "collecting"],
    ["a confirmed trip whose payment never settled", { payment: { ...paidTrip().payment, status: "PENDING" } }, "not_paid"],
  ])("%s does not qualify and nothing is written", async (_name, over, error) => {
    state.trip = paidTrip(over);
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error });
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
  });

  it("a missing trip is 404", async () => {
    state.trip = null;
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 404, error: "trip_not_found" });
  });

  it("losing a race to another creator is a conflict and syncs nothing", async () => {
    db.bookingCommissionSnapshot.createMany.mockResolvedValue({ count: 0 });
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error: "conflict" });
    expect(sync).not.toHaveBeenCalled();
  });

  it("removing when there is no record yet is refused", async () => {
    expect(await setManualLandingTripper("trip", null, admin)).toEqual({ ok: false, status: 422, error: "tripper_required" });
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
  });
});

describe("setManualLandingTripper: refunds", () => {
  it("syncs the refunds of every charge, after the transaction", async () => {
    state.trip = paidTrip({
      paymentMode: "INDIVIDUAL",
      payment: { ...paidTrip().payment, shares: [
        { amount: 500, status: "APPROVED", kind: "SHARE", stripePaymentIntentId: "pi_a" },
        { amount: 636, status: "APPROVED", kind: "SHARE", stripePaymentIntentId: "pi_b" },
      ] },
    });
    await setManualLandingTripper("trip", "juana", admin);
    expect(sync.mock.calls.map((c) => c[0])).toEqual(["pi_a", "pi_b"]);
    expect(state.syncedInTx).toBe(false);
    expect(db.bookingCommissionSnapshot.updateMany).toHaveBeenCalledWith({
      where: { tripRequestId: "trip", manualSetAt: { not: null } },
      data: { refundsConfirmedAt: expect.any(Date) },
    });
  });

  it("a failed sync still saves the record, but the refund total is not confirmed", async () => {
    sync.mockRejectedValue(new Error("stripe down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: true, refundsConfirmed: false });
    expect(db.bookingCommissionSnapshot.createMany).toHaveBeenCalled();
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("an intent Stripe cannot place counts as not confirmed", async () => {
    sync.mockResolvedValue("unknown");
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: true, refundsConfirmed: false });
  });

  it("a booking with nothing to sync is confirmed at once", async () => {
    state.trip = paidTrip({ payment: { ...paidTrip().payment, provider: "complimentary", amount: 0, stripePaymentIntentId: null } });
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: true, refundsConfirmed: true });
    expect(created().data[0]).toMatchObject({ refundsConfirmedAt: expect.any(Date) });
  });
});

describe("setManualLandingTripper: correcting and removing", () => {
  beforeEach(() => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot() });
  });

  it("changes a hand-set Landing Tripper while the costs are not final, guarded inside the write", async () => {
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: true, refundsConfirmed: true });
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
    const call = db.bookingCommissionSnapshot.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({
      id: "snap",
      manualSetAt: { not: null },
      OR: [{ costs: { is: null } }, { costs: { finalizedAt: null } }],
    });
    expect(call.data).toMatchObject({ landingTripperId: "juana", landingRate: 0.15, manualSetById: "admin-1", manualSetByName: "Admin Ana" });
    expect(call.data).not.toHaveProperty("linkedTripperId");
    expect(sync).not.toHaveBeenCalled();
  });

  it("removal clears only the Landing Tripper and keeps the record and its costs", async () => {
    expect(await setManualLandingTripper("trip", null, admin)).toEqual({ ok: true, refundsConfirmed: true });
    const call = db.bookingCommissionSnapshot.updateMany.mock.calls[0][0];
    expect(call.data).toMatchObject({
      landingTripperId: null, landingTripperName: null, landingTripperSlug: null, landingRate: null,
      manualSetById: "admin-1",
    });
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });

  it("final costs refuse the change without writing", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ costs: { finalizedAt: new Date() } }) });
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error: "costs_final" });
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("costs finalized between the read and the write still lose: the write itself refuses", async () => {
    db.bookingCommissionSnapshot.updateMany.mockResolvedValue({ count: 0 });
    db.tripRequest.findUnique
      .mockResolvedValueOnce(state.trip)
      .mockResolvedValueOnce(paidTrip({ commissionSnapshot: manualSnapshot({ costs: { finalizedAt: new Date() } }) }));
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error: "costs_final" });
  });
});

describe("once a commission of the booking was paid out", () => {
  const paidSnapshot = () => manualSnapshot({ payoutItems: [{ role: "LANDING" }], landingTripperId: "pedro", linkedTripperId: "ana" });

  it.each([["a Landing Tripper", "juana"], ["removal", null]])("refuses %s, with nothing written", async (_n, tripperId) => {
    state.trip = paidTrip({ commissionSnapshot: paidSnapshot() });
    expect(await setManualLandingTripper("trip", tripperId, admin)).toEqual({ ok: false, status: 409, error: "commission_paid" });
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("refuses even when the payout lands between the read and the write: lock first, then check, then write", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ landingTripperId: "pedro", linkedTripperId: "ana" }) });
    db.commissionPayoutItem.count.mockImplementation(async () => {
      calls.push("count");
      return 1;
    });
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error: "commission_paid" });
    expect(calls).toEqual(["lock:ana", "lock:juana", "lock:pedro", "count"]);
    expect(db.commissionPayoutItem.count).toHaveBeenCalledWith({ where: { snapshotId: "snap" } });
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("explains it to the admin instead of offering the Tripper list", async () => {
    state.trip = paidTrip({ commissionSnapshot: paidSnapshot() });
    expect(await loadManualLandingState("trip")).toEqual({ state: "commission_paid", trippers: [] });
  });
});

describe("a booking frozen at payment is never changed this way", () => {
  const frozen = (over: Record<string, unknown> = {}) =>
    paidTrip({ commissionSnapshot: { id: "snap", manualSetAt: null, costs: null, ...over } });

  it.each([["a Landing Tripper", "juana"], ["removal", null]])("refuses %s, with nothing written", async (_n, tripperId) => {
    state.trip = frozen();
    expect(await setManualLandingTripper("trip", tripperId, admin)).toEqual({ ok: false, status: 409, error: "frozen_at_payment" });
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
  });

  it("holds even when the booking was frozen with no Landing Tripper at all", async () => {
    state.trip = frozen({ landingTripperId: null });
    expect(await setManualLandingTripper("trip", "juana", admin)).toMatchObject({ ok: false, error: "frozen_at_payment" });
  });

  it("the write itself requires a hand-set record, so a stale read cannot slip through", async () => {
    // The read says hand-set, but by the time of the write the row is a payment freeze.
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot() });
    db.bookingCommissionSnapshot.updateMany.mockResolvedValue({ count: 0 });
    db.tripRequest.findUnique
      .mockResolvedValueOnce(state.trip)
      .mockResolvedValueOnce(frozen());
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: false, status: 409, error: "frozen_at_payment" });
    expect(db.bookingCommissionSnapshot.updateMany.mock.calls[0][0].where).toMatchObject({ manualSetAt: { not: null } });
  });
});

describe("retryManualRefundSync", () => {
  it("syncs again and confirms the total only when every charge was recorded", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ refundsConfirmedAt: null }) });
    expect(await retryManualRefundSync("trip")).toEqual({ ok: true, refundsConfirmed: true });
    expect(sync).toHaveBeenCalledWith("pi_1");
    expect(db.bookingCommissionSnapshot.updateMany).toHaveBeenCalledWith({
      where: { tripRequestId: "trip", manualSetAt: { not: null } },
      data: { refundsConfirmedAt: expect.any(Date) },
    });
  });

  it("stays unconfirmed when Stripe fails again", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot() });
    sync.mockRejectedValue(new Error("stripe down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await retryManualRefundSync("trip")).toEqual({ ok: true, refundsConfirmed: false });
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("a correction reports a total that was never confirmed as such", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ refundsConfirmedAt: null }) });
    expect(await setManualLandingTripper("trip", "juana", admin)).toEqual({ ok: true, refundsConfirmed: false });
  });

  it("is refused for a booking frozen at payment and for one with no record", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ manualSetAt: null }) });
    expect(await retryManualRefundSync("trip")).toEqual({ ok: false, status: 409, error: "frozen_at_payment" });
    state.trip = paidTrip();
    expect(await retryManualRefundSync("trip")).toEqual({ ok: false, status: 404, error: "no_commission_record" });
    expect(sync).not.toHaveBeenCalled();
  });
});

describe("loadManualLandingState", () => {
  const rows = [
    { id: "juana", name: "Juana", tripperSlug: "juana", commission: null },
    { id: "pedro", name: "Pedro", tripperSlug: null, commission: 0.12 },
  ];
  const trippers = [
    { id: "juana", name: "Juana", tripperSlug: "juana", rate: 0.15 },
    { id: "pedro", name: "Pedro", tripperSlug: null, rate: 0.12 },
  ];
  beforeEach(() => db.user.findMany.mockResolvedValue(rows));

  it("a paid booking nobody touched can be set, and lists active Trippers by name; it writes nothing", async () => {
    expect(await loadManualLandingState("trip")).toEqual({ state: "can_set", trippers });
    expect(db.user.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { roles: { has: "TRIPPER" }, isActive: true, deactivatedAt: null },
      orderBy: { name: "asc" },
    }));
    expect(db.bookingCommissionSnapshot.createMany).not.toHaveBeenCalled();
    expect(db.bookingCommissionSnapshot.updateMany).not.toHaveBeenCalled();
  });

  it("a hand-set record can be corrected until its costs are final", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot() });
    expect(await loadManualLandingState("trip")).toEqual({ state: "can_correct", trippers });
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ costs: { finalizedAt: new Date() } }) });
    expect(await loadManualLandingState("trip")).toEqual({ state: "locked", trippers: [] });
  });

  it("a record frozen at payment, or an unpaid trip, offers nothing", async () => {
    state.trip = paidTrip({ commissionSnapshot: manualSnapshot({ manualSetAt: null }) });
    expect(await loadManualLandingState("trip")).toEqual({ state: "frozen_at_payment", trippers: [] });
    state.trip = paidTrip({ status: "DRAFT" });
    expect(await loadManualLandingState("trip")).toEqual({ state: "not_eligible", trippers: [] });
    expect(db.user.findMany).not.toHaveBeenCalledWith(expect.anything());
  });

  it("is null for a missing trip", async () => {
    state.trip = null;
    expect(await loadManualLandingState("trip")).toBeNull();
  });
});
