import { describe, expect, it } from "vitest";
import type { AdminPayoutLine } from "@/lib/admin/types";
import { defaultSelection, formatCents, payoutTotalCents, selectionFor } from "../payoutSelection";

const line = (over: Partial<AdminPayoutLine>): AdminPayoutLine => ({
  tripRequestId: "t1",
  role: "LANDING",
  kind: "FIRST",
  tripStatus: "COMPLETED",
  rate: 0.15,
  commissionCents: 10500,
  paidCents: 0,
  owedCents: 10500,
  required: false,
  ...over,
});
const deduction = line({ tripRequestId: "t0", kind: "DEDUCTION", owedCents: -2500, required: true, paidCents: 10500, commissionCents: 8000 });

describe("payout selection", () => {
  it("selects every payable line by default, and never lists a deduction as a choice", () => {
    const lines = [line({}), line({ tripRequestId: "t2" }), deduction];
    expect([...defaultSelection(lines)].sort()).toEqual(["t1:LANDING", "t2:LANDING"]);
  });

  it("always includes the deductions, whatever is selected", () => {
    const lines = [line({}), line({ tripRequestId: "t2" }), deduction];
    expect(payoutTotalCents(lines, new Set(["t1:LANDING"]))).toBe(10500 - 2500);
    expect(payoutTotalCents(lines, new Set())).toBe(-2500);
  });

  it("sends only the chosen payable commissions", () => {
    const lines = [line({}), line({ tripRequestId: "t2" }), deduction];
    expect(selectionFor(lines, new Set(["t2:LANDING"]))).toEqual([{ tripRequestId: "t2", role: "LANDING" }]);
  });

  it("formats whole cents as USD without rounding errors", () => {
    expect(formatCents(10500, "en")).toBe("$105.00");
    expect(formatCents(-7, "en")).toBe("-$0.07");
    expect(formatCents(123456, "es")).toMatch(/1\.?234,56/);
  });
});
