import { describe, expect, it } from "vitest";
import { COMMISSION_ROLE } from "../COMMISSION_ROLES";
import { PAYOUT_LINE_KIND } from "../PAYOUT_LINE_KINDS";
import { PAYOUT_ROLES } from "@/lib/tripper/commission-payout-request";

describe("commission const maps", () => {
  it("lists every commission role once, keyed by itself", () => {
    expect(Object.values(COMMISSION_ROLE)).toEqual(["LANDING", "LINKED", "REFERRER"]);
    for (const [key, value] of Object.entries(COMMISSION_ROLE)) expect(value).toBe(key);
  });

  it("lists every payout line kind once, keyed by itself", () => {
    expect(Object.values(PAYOUT_LINE_KIND)).toEqual(["FIRST", "ADJUSTMENT", "DEDUCTION"]);
    for (const [key, value] of Object.entries(PAYOUT_LINE_KIND)) expect(value).toBe(key);
  });

  it("accepts exactly the commission roles in a payout request", () => {
    expect([...PAYOUT_ROLES]).toEqual(Object.values(COMMISSION_ROLE));
  });
});
