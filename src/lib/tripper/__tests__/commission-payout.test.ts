import { describe, expect, it } from "vitest";
import { settleCommission } from "../commission-payout";

describe("settleCommission", () => {
  it("a never-paid PAYABLE commission is owed in full", () => {
    expect(settleCommission({ amountCents: 10500, state: "PAYABLE", paidCents: [] })).toEqual({
      kind: "FIRST",
      paidCents: 0,
      owedCents: 10500,
    });
  });

  it.each(["CALCULATED", "PENDING_CALCULATION"] as const)("a never-paid %s commission is not payable", (state) => {
    expect(settleCommission({ amountCents: 10500, state, paidCents: [] })).toMatchObject({ kind: "NOT_PAYABLE", owedCents: 0 });
  });

  it("a never-paid commission worth 0 is not payable", () => {
    expect(settleCommission({ amountCents: 0, state: "PAYABLE", paidCents: [] })).toMatchObject({ kind: "NOT_PAYABLE", owedCents: 0 });
  });

  it("a commission that is unknown now is never owed", () => {
    expect(settleCommission({ amountCents: null, state: "PENDING_CALCULATION", paidCents: [10500] })).toMatchObject({ kind: "SETTLED", owedCents: 0 });
  });

  it("a fully paid commission has nothing left, whatever the trip status is now", () => {
    expect(settleCommission({ amountCents: 10500, state: "CALCULATED", paidCents: [10500] })).toEqual({
      kind: "SETTLED",
      paidCents: 10500,
      owedCents: 0,
    });
  });

  it("a refund after payout gives a negative balance, even when the trip is no longer payable", () => {
    expect(settleCommission({ amountCents: 8000, state: "CALCULATED", paidCents: [10500] })).toEqual({
      kind: "DEDUCTION",
      paidCents: 10500,
      owedCents: -2500,
    });
  });

  it("a deduction already recorded is not taken twice", () => {
    expect(settleCommission({ amountCents: 8000, state: "CALCULATED", paidCents: [10500, -2500] })).toMatchObject({
      kind: "SETTLED",
      paidCents: 8000,
      owedCents: 0,
    });
  });

  it("a commission that grew after payout is an adjustment owed to the Tripper", () => {
    expect(settleCommission({ amountCents: 11000, state: "PAYABLE", paidCents: [10500] })).toMatchObject({
      kind: "ADJUSTMENT",
      owedCents: 500,
    });
  });

  it("a commission refunded down to 0 after payout deducts all of it", () => {
    expect(settleCommission({ amountCents: 0, state: "CALCULATED", paidCents: [10500] })).toMatchObject({
      kind: "DEDUCTION",
      owedCents: -10500,
    });
  });
});
