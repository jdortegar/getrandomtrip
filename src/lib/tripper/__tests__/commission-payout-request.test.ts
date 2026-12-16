import { describe, expect, it } from "vitest";
import { parsePayoutRequest } from "../commission-payout-request";

const NOW = new Date("2026-12-16T15:00:00.000Z");
const valid = {
  items: [{ tripRequestId: "t1", role: "LANDING" }],
  expectedTotalCents: 10500,
  method: "STRIPE",
  reference: "  po_123  ",
  payoutDate: "2026-12-15",
};

describe("parsePayoutRequest", () => {
  it("accepts a complete request, trimming the reference and reading the date as UTC midnight", () => {
    expect(parsePayoutRequest(valid, NOW)).toEqual({
      ok: true,
      value: {
        items: [{ tripRequestId: "t1", role: "LANDING" }],
        expectedTotalCents: 10500,
        method: "STRIPE",
        reference: "po_123",
        payoutDate: new Date("2026-12-15T00:00:00.000Z"),
      },
    });
  });

  it("removes a commission selected twice", () => {
    const doubled = { ...valid, items: [...valid.items, ...valid.items] };
    expect(parsePayoutRequest(doubled, NOW)).toMatchObject({ ok: true, value: { items: valid.items } });
  });

  it.each([
    ["no reference", { reference: "   " }, "reference"],
    ["a reference that is too long", { reference: "x".repeat(201) }, "reference"],
    ["an unknown method", { method: "PAYPAL" }, "method"],
    ["a date that does not exist", { payoutDate: "2026-02-31" }, "payoutDate"],
    ["a date in the future", { payoutDate: "2026-12-18" }, "payoutDate"],
    ["a date that is not YYYY-MM-DD", { payoutDate: "16/12/2026" }, "payoutDate"],
    ["a total that is not whole cents", { expectedTotalCents: 10.5 }, "expectedTotalCents"],
    ["a role that does not exist", { items: [{ tripRequestId: "t1", role: "BOSS" }] }, "items"],
    ["items that are not a list", { items: "t1" }, "items"],
  ])("refuses %s", (_name, patch, field) => {
    expect(parsePayoutRequest({ ...valid, ...patch }, NOW)).toEqual({ ok: false, fields: [field] });
  });

  it("refuses a body that is not an object", () => {
    expect(parsePayoutRequest(null, NOW).ok).toBe(false);
  });

  it("accepts today", () => {
    expect(parsePayoutRequest({ ...valid, payoutDate: "2026-12-16" }, NOW).ok).toBe(true);
  });
});
