import { describe, expect, it } from "vitest";
import type { TripFacts } from "../commission-facts.server";
import { toTripperCommissionEntries } from "../tripper-commission-view";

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
          referrerTripperId: "referrer",
          referrerTripperName: "Rosa Referrer",
          referrerRate: 0.05,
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

const entries = (tripperId: string, t: TripFacts) =>
  toTripperCommissionEntries({
    tripperId,
    bookingId: "b1",
    paidAt: PAID_AT,
    trip: t,
  });
/** The only entry of the booking for this Tripper; null when there is none. */
const entry = (tripperId: string, t: TripFacts) => {
  const all = entries(tripperId, t);
  expect(all.length).toBeLessThanOrEqual(1);
  return all[0] ?? null;
};

describe("toTripperCommissionEntries", () => {
  it("gives the Landing Tripper exactly the margin view", () => {
    // charged 1500 - refunds 100 - taxes 100 = net 1300; margin = 1300 - 570 - 30 = 700; 15% = 105
    const result = entry("landing", trip());
    expect(result).toEqual({
      view: "LANDING",
      bookingId: "b1",
      paidAt: "2026-03-10T12:00:00.000Z",
      tripCancelled: false,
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
      payout: null,
      paidUsd: null,
      adjustmentUsd: null,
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
        "paidUsd",
        "payout",
        "adjustmentUsd",
        "rate",
        "reason",
        "refundsUsd",
        "state",
        "stripeFeeUsd",
        "tripCancelled",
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
      tripCancelled: false,
      state: "PAYABLE",
      rate: 0.02,
      reason: null,
      netSalesUsd: 1300,
      commissionUsd: 26,
      payout: null,
      paidUsd: null,
      adjustmentUsd: null,
    });
  });

  it("never leaks notes, the other beneficiary, who finalized, or contact data", () => {
    const text = JSON.stringify([
      entry("landing", trip()),
      entry("linked", trip()),
      entry("referrer", trip()),
    ]);
    for (const secret of [
      "SECRET NOTE",
      "Ada Admin",
      "admin1",
      "Lino Linked",
      "Lola Landing",
      "Rosa Referrer",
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
      tripCancelled: false,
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
      payout: null,
      paidUsd: null,
      adjustmentUsd: null,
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

  describe("the Landing Tripper's referrer", () => {
    it("sees exactly the margin, the rate and their commission", () => {
      // margin 700 * 5% = 35
      const result = entry("referrer", trip());
      expect(result).toEqual({
        view: "REFERRER",
        bookingId: "b1",
        paidAt: "2026-03-10T12:00:00.000Z",
        tripCancelled: false,
        state: "PAYABLE",
        rate: 0.05,
        reason: null,
        marginUsd: 700,
        commissionUsd: 35,
        payout: null,
        paidUsd: null,
        adjustmentUsd: null,
      });
      expect(Object.keys(result as object).sort()).toEqual(
        ["adjustmentUsd", "bookingId", "commissionUsd", "marginUsd", "paidAt", "paidUsd", "payout", "rate", "reason", "state", "tripCancelled", "view"],
      );
    });

    it("never sees costs, net sales, the amount charged, refunds, taxes, the fee or any other name", () => {
      const text = JSON.stringify(entries("referrer", trip()));
      expect(text).not.toMatch(
        /costs|netSales|amountCharged|refunds|passedOnTaxes|stripeFee|transportation|hotel|activities|extras|alsoLinked/,
      );
      for (const other of ["Lola Landing", "Lino Linked", "landing", "linked", "buyer", "SECRET NOTE"]) {
        expect(text).not.toContain(other);
      }
    });

    it("earns even when the Landing Tripper is the buyer", () => {
      const result = entry("referrer", trip({ userId: "landing" }));
      expect(result).toMatchObject({ view: "REFERRER", reason: null, commissionUsd: 35 });
      expect(entry("landing", trip({ userId: "landing" }))).toMatchObject({ reason: "BUYER", commissionUsd: 0 });
    });

    it("earns nothing, with the reason, when they are the buyer", () => {
      expect(entry("referrer", trip({ userId: "referrer" }))).toMatchObject({
        view: "REFERRER",
        reason: "BUYER",
        commissionUsd: 0,
      });
    });

    it("shows an explicit 0% rate as 0, not as missing", () => {
      expect(entry("referrer", trip({ snapshot: { referrerRate: 0 } }))).toMatchObject({ rate: 0, commissionUsd: 0 });
    });

    it("shows no amount while the calculation is pending", () => {
      const pending = trip({ snapshot: { costs: { passedOnTaxesUsd: 100, finalizedAt: null } as never } });
      expect(entry("referrer", pending)).toEqual({
        view: "REFERRER",
        bookingId: "b1",
        paidAt: "2026-03-10T12:00:00.000Z",
        tripCancelled: false,
        state: "PENDING_CALCULATION",
        rate: 0.05,
        reason: null,
        marginUsd: null,
        commissionUsd: null,
        payout: null,
        paidUsd: null,
        adjustmentUsd: null,
      });
    });

    it("is CALCULATED, not payable, until the trip is completed", () => {
      expect(entry("referrer", trip({ status: "REVEALED" }))).toMatchObject({ state: "CALCULATED", commissionUsd: 35 });
    });

    it("a person who is both Linked and the referrer gets both entries; net sales only in the Linked one", () => {
      const both = trip({ snapshot: { linkedTripperId: "referrer", referrerTripperId: "referrer" } });
      const [linked, referrer, ...rest] = entries("referrer", both);
      expect(rest).toEqual([]);
      expect(linked).toMatchObject({ view: "LINKED", netSalesUsd: 1300, commissionUsd: 26 });
      expect(referrer).toMatchObject({ view: "REFERRER", marginUsd: 700, commissionUsd: 35 });
      expect(JSON.stringify(referrer)).not.toMatch(/netSales/);
      expect(Object.keys(referrer as object)).not.toContain("netSalesUsd");
    });

    it("a Landing Tripper who is also Linked still sees one entry", () => {
      const same = trip({ snapshot: { linkedTripperId: "landing" } });
      expect(entries("landing", same)).toHaveLength(1);
    });

    it("a snapshot frozen before referrers existed has no referrer entry", () => {
      const legacy = trip({ snapshot: { referrerTripperId: undefined, referrerTripperName: undefined, referrerRate: undefined } as never });
      expect(entries("referrer", legacy)).toEqual([]);
      expect(entry("landing", legacy)).toMatchObject({ view: "LANDING", commissionUsd: 105 });
    });
  });

  it("tells every role when the trip was cancelled, and nothing else about the trip", () => {
    const cancelled = trip({ status: "CANCELLED" });
    for (const id of ["landing", "linked", "referrer"]) {
      expect(entry(id, cancelled)).toMatchObject({ state: "CALCULATED", tripCancelled: true });
      expect(entry(id, trip())).toMatchObject({ tripCancelled: false });
    }
  });

  describe("payouts", () => {
    const item = (over: Record<string, unknown> = {}) => ({
      role: "LANDING",
      amountCents: 10500,
      isInitial: true,
      payout: {
        tripperId: "landing",
        payoutDate: new Date("2026-12-15T00:00:00.000Z"),
        reference: "po_777",
        method: "STRIPE",
      },
      ...over,
    });
    const paid = (items: unknown[], status = "COMPLETED") =>
      trip({ status, snapshot: { payoutItems: items } as never });

    it("shows PAID with the payout date and the reference to the Tripper it belongs to", () => {
      expect(entry("landing", paid([item()]))).toMatchObject({
        view: "LANDING",
        state: "PAID",
        commissionUsd: 105,
        paidUsd: 105,
        adjustmentUsd: null,
        payout: { date: "2026-12-15T00:00:00.000Z", method: "STRIPE", reference: "po_777" },
      });
    });

    it("keeps PAID when the trip was cancelled afterwards, and shows the refund deduction in plain USD", () => {
      // refunded down to 800: Landing commission is 30.00 but 105.00 was paid
      const refunded = trip({ status: "CANCELLED", snapshot: { payoutItems: [item()] } as never });
      (refunded.payment as { refundedAmount: number }).refundedAmount = 600;
      expect(entry("landing", refunded)).toMatchObject({
        state: "PAID",
        commissionUsd: 30,
        paidUsd: 105,
        adjustmentUsd: -75,
        tripCancelled: true,
      });
    });

    it("a deduction already taken leaves no adjustment, and paid is the net", () => {
      const refunded = trip({
        snapshot: { payoutItems: [item(), item({ amountCents: -7500, isInitial: false })] } as never,
      });
      (refunded.payment as { refundedAmount: number }).refundedAmount = 600;
      expect(entry("landing", refunded)).toMatchObject({ state: "PAID", paidUsd: 30, adjustmentUsd: null });
    });

    it("gives each role exactly its whitelisted keys once paid, and never ids of payouts, admins or other Trippers", () => {
      const roleItem = (role: string) => item({ role });
      const all = paid([roleItem("LANDING"), roleItem("LINKED"), roleItem("REFERRER")]);
      const common = ["adjustmentUsd", "bookingId", "commissionUsd", "paidAt", "paidUsd", "payout", "rate", "reason", "state", "tripCancelled", "view"];
      const keysOf = (id: string) => {
        const result = entry(id, {
          ...all,
          commissionSnapshot: {
            ...all.commissionSnapshot,
            payoutItems: [{ ...roleItem(id.toUpperCase()), payout: { ...item().payout, tripperId: id } }],
          },
        } as TripFacts);
        expect(result).toMatchObject({ state: "PAID" });
        expect(Object.keys((result as { payout: object }).payout).sort()).toEqual(["date", "method", "reference"]);
        return Object.keys(result as object).sort();
      };
      expect(keysOf("linked")).toEqual([...common, "netSalesUsd"].sort());
      expect(keysOf("referrer")).toEqual([...common, "marginUsd"].sort());
      expect(keysOf("landing")).toEqual(
        [...common, "alsoLinked", "amountChargedUsd", "costs", "marginUsd", "passedOnTaxesUsd", "refundsUsd", "stripeFeeUsd"].sort(),
      );
    });

    it("never shows another Tripper's payout or reference", () => {
      const others = paid([item({ payout: { tripperId: "someone-else", payoutDate: new Date(), reference: "po_SECRET", method: "MERCURY" } })]);
      expect(JSON.stringify(entry("landing", others))).not.toContain("po_SECRET");
      // The Linked Tripper of the same booking sees nothing of the Landing payout.
      const linkedView = entry("linked", paid([item()]));
      expect(linkedView).toMatchObject({ state: "PAYABLE", payout: null, paidUsd: null });
      expect(JSON.stringify(linkedView)).not.toContain("po_777");
    });
  });
});
