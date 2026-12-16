import { describe, expect, it } from "vitest";
import {
  calculateBookingCommission,
  type CommissionCosts,
  type CommissionInput,
} from "../commission-calculator";

const usd = (dollars: number) => Math.round(dollars * 100);

/** USD 1,000 net sales (1,100 charged, 100 taxes) and USD 250 margin (730 costs, 20 fee). */
const COSTS: CommissionCosts = {
  passedOnTaxesCents: usd(100),
  transportationCents: usd(300),
  hotelCents: usd(300),
  activitiesCents: usd(100),
  extrasCents: usd(30),
  final: true,
};

function input(over: Partial<CommissionInput> = {}): CommissionInput {
  return {
    snapshot: {
      landingTripperId: "pedro",
      landingRate: 0.15,
      linkedTripperId: "juana",
      linkedRate: 0.02,
    },
    buyerId: "buyer",
    tripStatus: "CONFIRMED",
    amountChargedCents: usd(1100),
    refundsCents: 0,
    costs: COSTS,
    stripeFee: { status: "SETTLED", amountCents: usd(20) },
    ...over,
  };
}

const byRole = (r: ReturnType<typeof calculateBookingCommission>, role: string) =>
  r.beneficiaries.find((b) => b.role === role);

describe("calculateBookingCommission", () => {
  it("pays 15% of margin to the Landing Tripper and 2% of net sales to a different Linked Tripper", () => {
    const r = calculateBookingCommission(input());
    expect(r.netSalesCents).toBe(usd(1000));
    expect(r.marginCents).toBe(usd(250));
    expect(byRole(r, "LANDING")).toMatchObject({ tripperId: "pedro", baseKind: "MARGIN", baseCents: usd(250), rate: 0.15, amountCents: 3750 });
    expect(byRole(r, "LINKED")).toMatchObject({ tripperId: "juana", baseKind: "NET_SALES", baseCents: usd(1000), rate: 0.02, amountCents: 2000 });
  });

  it("net sales are charged minus refunds minus passed-on taxes; margin subtracts the four costs and the fee", () => {
    const r = calculateBookingCommission(input({ refundsCents: usd(50) }));
    expect(r.netSalesCents).toBe(usd(950));
    expect(r.marginCents).toBe(usd(200));
    expect(byRole(r, "LANDING")?.amountCents).toBe(3000);
    expect(byRole(r, "LINKED")?.amountCents).toBe(1900);
  });

  it("gives the Linked Tripper nothing when they are also the Landing Tripper", () => {
    const r = calculateBookingCommission(
      input({ snapshot: { landingTripperId: "pedro", landingRate: 0.15, linkedTripperId: "pedro", linkedRate: 0.02 } }),
    );
    expect(byRole(r, "LANDING")?.amountCents).toBe(3750);
    expect(byRole(r, "LINKED")).toMatchObject({ amountCents: 0, reason: "SAME_AS_LANDING" });
  });

  it("pays nobody who is the buyer, and still pays the other beneficiary", () => {
    const landingBuyer = calculateBookingCommission(input({ buyerId: "pedro" }));
    expect(byRole(landingBuyer, "LANDING")).toMatchObject({ amountCents: 0, reason: "BUYER" });
    expect(byRole(landingBuyer, "LINKED")?.amountCents).toBe(2000);
    const linkedBuyer = calculateBookingCommission(input({ buyerId: "juana" }));
    expect(byRole(linkedBuyer, "LINKED")).toMatchObject({ amountCents: 0, reason: "BUYER" });
    expect(byRole(linkedBuyer, "LANDING")?.amountCents).toBe(3750);
  });

  it("never returns a negative commission: zero or negative margin, zero sales, over-refund", () => {
    const zeroMargin = calculateBookingCommission(
      input({ stripeFee: { status: "SETTLED", amountCents: usd(20) }, costs: { ...COSTS, hotelCents: usd(550) } }),
    );
    expect(zeroMargin.marginCents).toBe(0);
    expect(byRole(zeroMargin, "LANDING")).toMatchObject({ amountCents: 0, reason: "NO_BASE" });
    expect(byRole(zeroMargin, "LINKED")?.amountCents).toBe(2000);

    const negative = calculateBookingCommission(input({ costs: { ...COSTS, hotelCents: usd(900) } }));
    expect(negative.marginCents).toBeLessThan(0);
    expect(byRole(negative, "LANDING")?.amountCents).toBe(0);

    const free = calculateBookingCommission(
      input({ amountChargedCents: 0, costs: { ...COSTS, passedOnTaxesCents: 0, transportationCents: 0, hotelCents: 0, activitiesCents: 0, extrasCents: 0 }, stripeFee: { status: "SETTLED", amountCents: 0 } }),
    );
    expect(free.beneficiaries.every((b) => b.amountCents === 0)).toBe(true);

    const overRefund = calculateBookingCommission(input({ refundsCents: usd(5000) }));
    expect(overRefund.beneficiaries.every((b) => (b.amountCents ?? 0) >= 0)).toBe(true);
    expect(byRole(overRefund, "LINKED")?.amountCents).toBe(0);
  });

  it("rounds each commission once, in whole cents", () => {
    // net sales 333.33 -> 2% = 6.6666 -> 6.67 ; margin 100.05 -> 15% = 15.0075 -> 15.01
    const r = calculateBookingCommission(
      input({
        amountChargedCents: 33333,
        costs: { passedOnTaxesCents: 0, transportationCents: 23328, hotelCents: 0, activitiesCents: 0, extrasCents: 0, final: true },
        stripeFee: { status: "SETTLED", amountCents: 0 },
      }),
    );
    expect(r.marginCents).toBe(10005);
    expect(byRole(r, "LANDING")?.amountCents).toBe(1501);
    expect(byRole(r, "LINKED")?.amountCents).toBe(667);
  });

  describe("states", () => {
    it("is pending calculation until costs are final, with no amounts and no margin", () => {
      const r = calculateBookingCommission(input({ costs: { ...COSTS, final: false } }));
      expect(r.state).toBe("PENDING_CALCULATION");
      expect(r.marginCents).toBeNull();
      expect(r.beneficiaries.every((b) => b.amountCents === null && b.state === "PENDING_CALCULATION")).toBe(true);
    });

    it("is pending calculation with no costs at all", () => {
      expect(calculateBookingCommission(input({ costs: null })).state).toBe("PENDING_CALCULATION");
    });

    it.each(["PENDING", "UNSUPPORTED_CURRENCY"] as const)("never treats a %s Stripe fee as 0", (status) => {
      const r = calculateBookingCommission(input({ stripeFee: { status, amountCents: null } }));
      expect(r.state).toBe("PENDING_CALCULATION");
      expect(r.marginCents).toBeNull();
      expect(r.beneficiaries.every((b) => b.amountCents === null)).toBe(true);
    });

    it("is calculated when costs are final and the fee is known, until the trip is COMPLETED", () => {
      expect(calculateBookingCommission(input()).state).toBe("CALCULATED");
      expect(calculateBookingCommission(input({ tripStatus: "REVEALED" })).state).toBe("CALCULATED");
      expect(calculateBookingCommission(input({ tripStatus: "CANCELLED" })).state).toBe("CALCULATED");
    });

    it("is payable once the trip is COMPLETED", () => {
      const r = calculateBookingCommission(input({ tripStatus: "COMPLETED" }));
      expect(r.state).toBe("PAYABLE");
      expect(r.beneficiaries.every((b) => b.state === "PAYABLE")).toBe(true);
    });

    it("keeps the margin hidden but net sales visible when the fee is unknown", () => {
      const r = calculateBookingCommission(input({ stripeFee: { status: "PENDING", amountCents: null } }));
      expect(r.netSalesCents).toBe(usd(1000));
    });

    it("has no net sales while passed-on taxes are still empty", () => {
      const r = calculateBookingCommission(input({ costs: { ...COSTS, passedOnTaxesCents: null, final: false } }));
      expect(r.netSalesCents).toBeNull();
    });
  });

  it("lists only the roles the booking froze", () => {
    const r = calculateBookingCommission(
      input({ snapshot: { landingTripperId: null, landingRate: null, linkedTripperId: "juana", linkedRate: 0.02 } }),
    );
    expect(r.beneficiaries.map((b) => b.role)).toEqual(["LINKED"]);
  });

  describe("referrer (the Landing Tripper's referrer)", () => {
    const withReferrer = (over: Partial<CommissionInput["snapshot"]> = {}, rest: Partial<CommissionInput> = {}) =>
      input({
        snapshot: {
          landingTripperId: "pedro", landingRate: 0.15,
          linkedTripperId: "juana", linkedRate: 0.02,
          referrerTripperId: "rosa", referrerRate: 0.05,
          ...over,
        },
        ...rest,
      });

    it("pays its rate on margin and never lowers the Landing Tripper's 15%", () => {
      const r = calculateBookingCommission(withReferrer());
      expect(byRole(r, "REFERRER")).toMatchObject({ tripperId: "rosa", baseKind: "MARGIN", baseCents: usd(250), rate: 0.05, amountCents: 1250 });
      expect(byRole(r, "LANDING")?.amountCents).toBe(3750);
      expect(byRole(r, "LINKED")?.amountCents).toBe(2000);
    });

    it("pays an explicit 0% rate as 0, not as missing", () => {
      const r = calculateBookingCommission(withReferrer({ referrerRate: 0 }));
      expect(byRole(r, "REFERRER")).toMatchObject({ rate: 0, amountCents: 0 });
    });

    it("pays the referrer even when the Landing Tripper is the buyer", () => {
      const r = calculateBookingCommission(withReferrer({}, { buyerId: "pedro" }));
      expect(byRole(r, "LANDING")).toMatchObject({ amountCents: 0, reason: "BUYER" });
      expect(byRole(r, "REFERRER")).toMatchObject({ amountCents: 1250, reason: null });
    });

    it("pays the referrer nothing when they are the buyer", () => {
      const r = calculateBookingCommission(withReferrer({}, { buyerId: "rosa" }));
      expect(byRole(r, "REFERRER")).toMatchObject({ amountCents: 0, reason: "BUYER" });
    });

    it("lets one person be the Linked Tripper and the referrer: both are paid", () => {
      const r = calculateBookingCommission(withReferrer({ linkedTripperId: "rosa" }));
      expect(byRole(r, "LINKED")).toMatchObject({ tripperId: "rosa", amountCents: 2000 });
      expect(byRole(r, "REFERRER")).toMatchObject({ tripperId: "rosa", amountCents: 1250 });
    });

    it("has no referrer for a snapshot frozen before referrers existed", () => {
      const r = calculateBookingCommission(input());
      expect(byRole(r, "REFERRER")).toBeUndefined();
      expect(r.beneficiaries).toHaveLength(2);
    });

    it("stays pending, with no amount, while the margin is unknown", () => {
      const r = calculateBookingCommission(withReferrer({}, { costs: null }));
      expect(byRole(r, "REFERRER")).toMatchObject({ state: "PENDING_CALCULATION", baseCents: null, amountCents: null });
    });
  });
});
