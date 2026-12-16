import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { tripRequest: { findMany: vi.fn() } },
}));

import { prisma } from "@/lib/prisma";
import { loadTripperCommissions } from "../tripper-commissions.server";

const findMany = prisma.tripRequest.findMany as unknown as ReturnType<
  typeof vi.fn
>;

function costs(overrides: Record<string, unknown> = {}) {
  return {
    passedOnTaxesUsd: 100,
    transportationUsd: 200,
    hotelUsd: 300,
    activitiesUsd: 50,
    extrasUsd: 20,
    stripeFeeManualUsd: null,
    internalNotes: "SECRET NOTE",
    finalizedAt: new Date("2026-03-20T00:00:00.000Z"),
    finalizedByName: "Ada Admin",
    ...overrides,
  };
}

function row(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    userId: "buyer",
    status: "COMPLETED",
    paymentMode: "TOTAL",
    payment: {
      amount: 1500,
      status: "APPROVED",
      refundedAmount: 0,
      shares: [],
      paidAt: new Date("2026-03-10T12:00:00.000Z"),
      createdAt: new Date("2026-03-10T11:00:00.000Z"),
    },
    commissionSnapshot: {
      id: `s-${id}`,
      frozenAt: new Date("2026-03-10T12:00:01.000Z"),
      landingTripperId: "me",
      landingTripperName: "Me",
      landingRate: 0.15,
      linkedTripperId: "other",
      linkedTripperName: "Other",
      linkedRate: 0.02,
      referrerTripperId: null,
      referrerTripperName: null,
      referrerRate: null,
      stripeFeeStatus: "SETTLED",
      stripeFeeUsd: 30,
      costs: costs(),
    },
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("loadTripperCommissions", () => {
  it("loads every booking in one query, by the frozen snapshot or the old owner rule", async () => {
    findMany.mockResolvedValue([row("a"), row("b"), row("c")]);
    await loadTripperCommissions("me");
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany.mock.calls[0][0].where).toEqual({
      OR: [
        {
          commissionSnapshot: {
            OR: [
              { landingTripperId: "me" },
              { linkedTripperId: "me" },
              { referrerTripperId: "me" },
            ],
          },
        },
        {
          commissionSnapshot: null,
          experience: { ownerId: "me" },
          payment: { status: { in: ["APPROVED", "COMPLETED"] } },
        },
      ],
    });
  });

  it("totals payable and merely calculated commissions separately", async () => {
    findMany.mockResolvedValue([
      row("done"), // margin 800, 120 payable
      row("soon", { status: "REVEALED" }), // 120 calculated
      row("later", {
        status: "CONFIRMED",
        commissionSnapshot: { ...row("x").commissionSnapshot, costs: null },
      }), // pending
    ]);
    const result = await loadTripperCommissions("me");
    expect(result.totals).toEqual({ payableUsd: 120, calculatedUsd: 120, paidUsd: 0, outstandingDeductionUsd: 0 });
    expect(result.counts).toEqual({ pendingCalculation: 1, priorSystem: 0 });
    expect(result.entries.map((e) => [e.bookingId, e.state])).toEqual([
      ["done", "PAYABLE"],
      ["soon", "CALCULATED"],
      ["later", "PENDING_CALCULATION"],
    ]);
  });

  it("lists a booking without a snapshot as prior to the new system, adding nothing to the totals", async () => {
    findMany.mockResolvedValue([row("old", { commissionSnapshot: null })]);
    const result = await loadTripperCommissions("me");
    expect(result.entries).toEqual([
      {
        view: "PRIOR_SYSTEM",
        bookingId: "old",
        paidAt: "2026-03-10T12:00:00.000Z",
        state: "PRIOR_SYSTEM",
      },
    ]);
    expect(result.totals).toEqual({ payableUsd: 0, calculatedUsd: 0, paidUsd: 0, outstandingDeductionUsd: 0 });
    expect(result.counts).toEqual({ pendingCalculation: 0, priorSystem: 1 });
  });

  it("returns one entry for a Tripper who is both Landing and Linked", async () => {
    const snap = { ...row("x").commissionSnapshot, linkedTripperId: "me" };
    findMany.mockResolvedValue([row("a", { commissionSnapshot: snap })]);
    const result = await loadTripperCommissions("me");
    expect(result.entries).toHaveLength(1);
    expect(result.totals.payableUsd).toBe(120);
  });

  it("orders newest payment first and never returns notes or other identities", async () => {
    const older = row("older", {
      payment: {
        ...row("x").payment,
        paidAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
    findMany.mockResolvedValue([older, row("newer")]);
    const result = await loadTripperCommissions("me");
    expect(result.entries.map((e) => e.bookingId)).toEqual(["newer", "older"]);
    expect(JSON.stringify(result)).not.toMatch(
      /SECRET NOTE|Ada Admin|Other|buyer/,
    );
  });

  it("lists the referrer's bookings with the margin view only, and counts them in the totals", async () => {
    const snap = {
      ...row("x").commissionSnapshot,
      landingTripperId: "pedro",
      linkedTripperId: "other",
      referrerTripperId: "me",
      referrerTripperName: "Me",
      referrerRate: 0.05,
    };
    findMany.mockResolvedValue([row("a", { commissionSnapshot: snap })]);
    const result = await loadTripperCommissions("me");
    expect(result.entries).toEqual([
      {
        view: "REFERRER",
        bookingId: "a",
        paidAt: "2026-03-10T12:00:00.000Z",
        tripCancelled: false,
        state: "PAYABLE",
        rate: 0.05,
        reason: null,
        marginUsd: 800,
        commissionUsd: 40,
        payout: null,
        paidUsd: null,
        adjustmentUsd: null,
      },
    ]);
    expect(result.totals).toEqual({ payableUsd: 40, calculatedUsd: 0, paidUsd: 0, outstandingDeductionUsd: 0 });
  });

  it("lists two entries for one booking when the same Tripper is Linked and the referrer, and totals both", async () => {
    const snap = {
      ...row("x").commissionSnapshot,
      landingTripperId: "pedro",
      linkedTripperId: "me",
      referrerTripperId: "me",
      referrerRate: 0.05,
    };
    findMany.mockResolvedValue([row("a", { commissionSnapshot: snap })]);
    const result = await loadTripperCommissions("me");
    expect(result.entries.map((e) => [e.bookingId, e.view])).toEqual([
      ["a", "LINKED"],
      ["a", "REFERRER"],
    ]);
    // net sales 1400 * 2% = 28, margin 800 * 5% = 40
    expect(result.totals.payableUsd).toBe(68);
  });

  it("keeps paid apart from payable, and shows an outstanding deduction after a refund", async () => {
    const payout = { tripperId: "me", payoutDate: new Date("2026-12-15T00:00:00.000Z"), reference: "po_9", method: "MERCURY" };
    const paidRow = (id: string, refunded: number, status = "COMPLETED") => {
      const base = row(id, { status });
      return {
        ...base,
        payment: { ...base.payment, refundedAmount: refunded },
        commissionSnapshot: {
          ...base.commissionSnapshot,
          payoutItems: [{ role: "LANDING", amountCents: 12000, isInitial: true, payout }],
        },
      };
    };
    findMany.mockResolvedValue([
      row("open"), // 120.00 payable
      paidRow("paid", 0), // paid 120.00, unchanged
      paidRow("refunded", 400, "CANCELLED"), // margin 400: 60.00 now, 60.00 too much was paid
    ]);
    const result = await loadTripperCommissions("me");
    expect(result.totals).toEqual({ payableUsd: 120, calculatedUsd: 0, paidUsd: 240, outstandingDeductionUsd: 60 });
    const states = Object.fromEntries(result.entries.map((e) => [e.bookingId, e.state]));
    expect(states).toEqual({ open: "PAYABLE", paid: "PAID", refunded: "PAID" });
  });
});
