import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = { stripePaymentIntentId: string; feeUsd: number | null; currency: string; snapshotId: string };
interface State {
  snapshot: null | {
    id: string;
    stripeFeeStatus: string;
    stripeFeeUsd: number | null;
    tripRequest: {
      paymentMode: "TOTAL" | "INDIVIDUAL";
      topUpDeadline: Date | null;
      payment: null | {
        status: string;
        stripePaymentIntentId: string | null;
        providerPaymentId?: string | null;
        shares: { kind: string; status: string; stripePaymentIntentId: string | null }[];
      };
    };
  };
  fees: Row[];
}
const state = vi.hoisted(() => ({ snapshot: null, fees: [] }) as unknown as State);
const db = vi.hoisted(() => ({
  bookingCommissionSnapshot: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  bookingStripeFee: { createMany: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const stripe = vi.hoisted(() => ({ paymentIntents: { retrieve: vi.fn() } }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => stripe }));

import { fillStripeFee, runStripeFeePass } from "../stripe-fee.server";

const intentWith = (balance: unknown) => ({ id: "x", latest_charge: { balance_transaction: balance } });
const usd = (fee: number) => intentWith({ currency: "usd", fee });

function totalTrip(over: Partial<NonNullable<State["snapshot"]>["tripRequest"]> = {}) {
  return {
    paymentMode: "TOTAL" as const,
    topUpDeadline: null,
    payment: { status: "APPROVED", stripePaymentIntentId: "pi_1", shares: [] },
    ...over,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  state.fees = [];
  state.snapshot = { id: "snap", stripeFeeStatus: "PENDING", stripeFeeUsd: null, tripRequest: totalTrip() };
  db.bookingCommissionSnapshot.findUnique.mockImplementation(async () =>
    state.snapshot && { ...state.snapshot, fees: state.fees });
  db.bookingStripeFee.createMany.mockImplementation(async ({ data }: { data: Row[] }) => {
    let count = 0;
    for (const row of data) {
      if (state.fees.some((f) => f.stripePaymentIntentId === row.stripePaymentIntentId)) continue;
      state.fees.push(row);
      count++;
    }
    return { count };
  });
  db.bookingStripeFee.findMany.mockImplementation(async () => [...state.fees]);
  db.bookingCommissionSnapshot.updateMany.mockImplementation(async ({ where, data }) => {
    if (!state.snapshot || (where.stripeFeeStatus && where.stripeFeeStatus !== state.snapshot.stripeFeeStatus)) return { count: 0 };
    Object.assign(state.snapshot, data);
    return { count: 1 };
  });
});

describe("fillStripeFee", () => {
  it("saves the fee of a total payment from Stripe's balance transaction, read outside any transaction", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(87)); // 87 cents
    await fillStripeFee("trip");
    expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_1", { expand: ["latest_charge.balance_transaction"] });
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 0.87 });
  });

  it("finds the charge of an older payment that keeps its Stripe id only in providerPaymentId", async () => {
    state.snapshot!.tripRequest = totalTrip({
      payment: { status: "APPROVED", stripePaymentIntentId: null, providerPaymentId: "pi_legacy", shares: [] },
    });
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(87));
    await fillStripeFee("trip");
    expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_legacy", expect.anything());
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 0.87 });
  });

  it("still finds the charge once a refund moved the payment to PARTIALLY_REFUNDED", async () => {
    state.snapshot!.tripRequest = totalTrip({
      payment: { status: "PARTIALLY_REFUNDED", stripePaymentIntentId: "pi_1", providerPaymentId: null, shares: [] },
    });
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(5028));
    await fillStripeFee("trip");
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 50.28 });
  });

  it("leaves a fee an admin typed by hand alone, so Stripe never changes it afterwards", async () => {
    (state.snapshot as unknown as { costs: unknown }).costs = { stripeFeeManualUsd: 12 };
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(87));
    await fillStripeFee("trip");
    expect(stripe.paymentIntents.retrieve).not.toHaveBeenCalled();
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "PENDING", stripeFeeUsd: null });
  });

  it("stays pending when Stripe has not attached the balance transaction yet", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue(intentWith("txn_123")); // not expanded / not ready
    await fillStripeFee("trip");
    expect(state.fees).toEqual([]);
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "PENDING", stripeFeeUsd: null });
    stripe.paymentIntents.retrieve.mockResolvedValue({ id: "x", latest_charge: null });
    await fillStripeFee("trip");
    expect(state.snapshot?.stripeFeeStatus).toBe("PENDING");
  });

  it("does not store a wrong number when Stripe settled in another currency", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue(intentWith({ currency: "eur", fee: 120 }));
    await fillStripeFee("trip");
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "UNSUPPORTED_CURRENCY", stripeFeeUsd: null });
    expect(state.fees[0]).toMatchObject({ currency: "eur", feeUsd: null });
  });

  it("running twice (replay, or confirm-payment racing the webhook) neither changes nor double counts the total", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(87));
    await Promise.all([fillStripeFee("trip"), fillStripeFee("trip")]);
    await fillStripeFee("trip");
    expect(state.fees).toHaveLength(1);
    expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 0.87 });
  });

  it("does nothing, and never calls Stripe, for a booking paid before the new system or already settled", async () => {
    state.snapshot = null;
    await fillStripeFee("trip");
    state.snapshot = { id: "snap", stripeFeeStatus: "SETTLED", stripeFeeUsd: 0, tripRequest: totalTrip({ payment: null }) };
    await fillStripeFee("trip");
    expect(stripe.paymentIntents.retrieve).not.toHaveBeenCalled();
  });

  describe("split payments", () => {
    const split = (extra: { kind: string; status: string; stripePaymentIntentId: string | null }[] = [], over = {}) => {
      state.snapshot!.tripRequest = totalTrip({
        paymentMode: "INDIVIDUAL",
        payment: {
          status: "APPROVED",
          stripePaymentIntentId: "pi_org",
          shares: [
            { kind: "SHARE", status: "APPROVED", stripePaymentIntentId: "pi_org" },
            { kind: "SHARE", status: "APPROVED", stripePaymentIntentId: "pi_ana" },
            { kind: "SHARE", status: "CANCELLED", stripePaymentIntentId: "pi_cancelled" },
            ...extra,
          ],
        },
        ...over,
      });
    };
    beforeEach(() => {
      stripe.paymentIntents.retrieve.mockImplementation(async (id: string) =>
        usd(id === "pi_org" ? 100 : id === "pi_ana" ? 50 : 25));
    });

    it("sums the fee of every paid charge and ignores unpaid ones", async () => {
      split();
      await fillStripeFee("trip");
      expect(stripe.paymentIntents.retrieve).toHaveBeenCalledTimes(2);
      expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 1.5 });
    });

    it("waits for the top-up grace period to close before settling, then includes the top-ups", async () => {
      split([{ kind: "TOP_UP", status: "APPROVED", stripePaymentIntentId: "pi_top" }], { topUpDeadline: new Date(Date.now() + 1e6) });
      await fillStripeFee("trip");
      expect(state.snapshot).toMatchObject({ stripeFeeStatus: "PENDING", stripeFeeUsd: null });
      state.snapshot!.tripRequest.topUpDeadline = null;
      await fillStripeFee("trip");
      expect(state.snapshot).toMatchObject({ stripeFeeStatus: "SETTLED", stripeFeeUsd: 1.75 });
      expect(state.fees).toHaveLength(3);
    });

    it("waits while a top-up or remainder is still owed", async () => {
      split([{ kind: "ORGANIZER_REMAINDER", status: "PENDING", stripePaymentIntentId: null }]);
      await fillStripeFee("trip");
      expect(state.snapshot?.stripeFeeStatus).toBe("PENDING");
    });

    it("only fetches charges it has no fee for yet", async () => {
      split();
      state.fees.push({ stripePaymentIntentId: "pi_org", feeUsd: 1, currency: "usd", snapshotId: "snap" });
      await fillStripeFee("trip");
      expect(stripe.paymentIntents.retrieve).toHaveBeenCalledTimes(1);
      expect(stripe.paymentIntents.retrieve).toHaveBeenCalledWith("pi_ana", expect.anything());
      expect(state.snapshot?.stripeFeeUsd).toBe(1.5);
    });
  });
});

describe("runStripeFeePass", () => {
  it("retries every pending fee, oldest check first, and keeps going when one fails", async () => {
    db.bookingCommissionSnapshot.findMany.mockResolvedValue([
      { tripRequestId: "a" }, { tripRequestId: "b" },
    ]);
    db.bookingCommissionSnapshot.findUnique.mockRejectedValueOnce(new Error("db down"));
    stripe.paymentIntents.retrieve.mockResolvedValue(usd(10));
    const result = await runStripeFeePass();
    expect(db.bookingCommissionSnapshot.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        stripeFeeStatus: "PENDING",
        NOT: { costs: { is: { stripeFeeManualUsd: { not: null } } } },
      },
      orderBy: { stripeFeeCheckedAt: { sort: "asc", nulls: "first" } },
    }));
    expect(result).toEqual({ checked: 2, failed: 1 });
  });
});
