import { describe, expect, it } from "vitest";
import type { TripFacts } from "../commission-facts.server";
import { toTripperCommissionEntry } from "../tripper-commission-view";

const PAID_AT = new Date("2026-03-10T12:00:00.000Z");

type Snapshot = NonNullable<TripFacts["commissionSnapshot"]>;

function trip(
  overrides: {
    snapshot?: Partial<Snapshot> | null;
    status?: string;
    userId?: string;
  } = {},
): TripFacts {
  const snapshot =
    overrides.snapshot === null
      ? null
      : ({
          id: "snap1",
          landingTripperId: "landing",
          landingTripperName: "Lola Landing",
          landingRate: 0.15,
          linkedTripperId: "linked",
          linkedTripperName: "Lino Linked",
          linkedRate: 0.02,
          stripeFeeStatus: "SETTLED",
          stripeFeeUsd: 30,
          costs: {
            id: "c1",
            snapshotId: "snap1",
            passedOnTaxesUsd: 100,
            transportationUsd: 200,
            hotelUsd: 300,
            activitiesUsd: 50,
            extrasUsd: 20,
            stripeFeeManualUsd: null,
            internalNotes: "SECRET NOTE",
            finalizedAt: new Date("2026-03-20T00:00:00.000Z"),
            finalizedById: "admin1",
            finalizedByName: "Ada Admin",
          },
          ...overrides.snapshot,
        } as unknown as Snapshot);
  return {
    userId: overrides.userId ?? "buyer",
    status: overrides.status ?? "COMPLETED",
    paymentMode: "TOTAL",
    payment: {
      amount: 1500,
      status: "APPROVED",
      refundedAmount: 100,
      shares: [],
    },
    commissionSnapshot: snapshot,
  } as unknown as TripFacts;
}

const entry = (tripperId: string, t: TripFacts) =>
  toTripperCommissionEntry({
    tripperId,
    bookingId: "b1",
    paidAt: PAID_AT,
    trip: t,
  });

describe("toTripperCommissionEntry", () => {
  it("gives the Landing Tripper exactly the margin view", () => {
    // charged 1500 - refunds 100 - taxes 100 = net 1300; margin = 1300 - 570 - 30 = 700; 15% = 105
    const result = entry("landing", trip());
    expect(result).toEqual({
      view: "LANDING",
      bookingId: "b1",
      paidAt: "2026-03-10T12:00:00.000Z",
      state: "PAYABLE",
      rate: 0.15,
      reason: null,
      alsoLinked: false,
      amountChargedUsd: 1500,
      refundsUsd: 100,
      passedOnTaxesUsd: 100,
      costs: {
        transportationUsd: 200,
        hotelUsd: 300,
        activitiesUsd: 50,
        extrasUsd: 20,
      },
      stripeFeeUsd: 30,
      marginUsd: 700,
      commissionUsd: 105,
    });
    expect(Object.keys(result as object).sort()).toEqual(
      [
        "alsoLinked",
        "amountChargedUsd",
        "bookingId",
        "commissionUsd",
        "costs",
        "marginUsd",
        "paidAt",
        "passedOnTaxesUsd",
        "rate",
        "reason",
        "refundsUsd",
        "state",
        "stripeFeeUsd",
        "view",
      ].sort(),
    );
  });

  it("gives the Linked Tripper only net sales, rate and commission", () => {
    // net sales 1300 * 2% = 26
    const result = entry("linked", trip());
    expect(result).toEqual({
      view: "LINKED",
      bookingId: "b1",
      paidAt: "2026-03-10T12:00:00.000Z",
      state: "PAYABLE",
      rate: 0.02,
      reason: null,
      netSalesUsd: 1300,
      commissionUsd: 26,
    });
  });

  it("never leaks notes, the other beneficiary, who finalized, or contact data", () => {
    const text = JSON.stringify([
      entry("landing", trip()),
      entry("linked", trip()),
    ]);
    for (const secret of [
      "SECRET NOTE",
      "Ada Admin",
      "admin1",
      "Lino Linked",
      "Lola Landing",
      'linked"',
      "buyer",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).not.toMatch(/internalNotes|finalizedBy|email|phone/i);
  });

  it("shows no amount at all while the calculation is pending, even with partial costs", () => {
    const pending = trip({
      snapshot: {
        costs: {
          passedOnTaxesUsd: 100,
          transportationUsd: 200,
          hotelUsd: null,
          finalizedAt: null,
        } as never,
      },
    });
    expect(entry("landing", pending)).toEqual({
      view: "LANDING",
      bookingId: "b1",
      paidAt: "2026-03-10T12:00:00.000Z",
      state: "PENDING_CALCULATION",
      rate: 0.15,
      reason: null,
      alsoLinked: false,
      amountChargedUsd: null,
      refundsUsd: null,
      passedOnTaxesUsd: null,
      costs: {
        transportationUsd: null,
        hotelUsd: null,
        activitiesUsd: null,
        extrasUsd: null,
      },
      stripeFeeUsd: null,
      marginUsd: null,
      commissionUsd: null,
    });
    expect(entry("linked", pending)).toMatchObject({
      view: "LINKED",
      netSalesUsd: null,
      commissionUsd: null,
    });
  });

  it("is CALCULATED, not payable, until the trip is completed", () => {
    expect(entry("landing", trip({ status: "REVEALED" }))).toMatchObject({
      state: "CALCULATED",
      commissionUsd: 105,
    });
  });

  it("explains a zero commission when the Tripper is the buyer", () => {
    const result = entry("landing", trip({ userId: "landing" }));
    expect(result).toMatchObject({
      view: "LANDING",
      reason: "BUYER",
      commissionUsd: 0,
    });
  });

  it("shows one Landing entry, marked alsoLinked, when the Landing Tripper is also the Linked Tripper", () => {
    const same = trip({ snapshot: { linkedTripperId: "landing" } });
    expect(entry("landing", same)).toMatchObject({
      view: "LANDING",
      alsoLinked: true,
      commissionUsd: 105,
    });
  });

  it("returns null for a Tripper the booking does not name", () => {
    expect(entry("stranger", trip())).toBeNull();
  });

  it("marks a booking without a snapshot as prior to the new system, with no amount", () => {
    const result = entry("owner", trip({ snapshot: null }));
    expect(result).toEqual({
      view: "PRIOR_SYSTEM",
      bookingId: "b1",
      paidAt: "2026-03-10T12:00:00.000Z",
      state: "PRIOR_SYSTEM",
    });
  });
});
