import { describe, expect, it } from "vitest";
import { missingForFinalize, parseCostsRequest } from "../booking-costs";

describe("parseCostsRequest", () => {
  it("accepts a partial save: only the sent fields, null clears, missing is left alone", () => {
    const r = parseCostsRequest({ hotelUsd: 120.5, extrasUsd: null, internalNotes: "  call hotel " });
    expect(r).toEqual({
      ok: true,
      action: "save",
      patch: { hotelUsd: 120.5, extrasUsd: null, internalNotes: "call hotel" },
    });
  });

  it("accepts an explicit 0 (different from empty)", () => {
    expect(parseCostsRequest({ passedOnTaxesUsd: 0 })).toMatchObject({ ok: true, patch: { passedOnTaxesUsd: 0 } });
  });

  it.each([
    ["negative", -1],
    ["a string", "12"],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["more than 2 decimals", 1.234],
    ["absurdly large", 1e12],
    ["boolean", true],
  ])("rejects %s with a per-field error", (_label, value) => {
    expect(parseCostsRequest({ transportationUsd: value })).toEqual({
      ok: false,
      errors: { transportationUsd: "invalid_amount" },
    });
  });

  it("rejects a negative manual Stripe fee", () => {
    expect(parseCostsRequest({ stripeFeeManualUsd: -0.5 })).toMatchObject({ ok: false, errors: { stripeFeeManualUsd: "invalid_amount" } });
  });

  it("collects every invalid field", () => {
    const r = parseCostsRequest({ hotelUsd: -1, activitiesUsd: "x" });
    expect(r).toMatchObject({ ok: false, errors: { hotelUsd: "invalid_amount", activitiesUsd: "invalid_amount" } });
  });

  it("rejects bad notes, bad action and non-object bodies", () => {
    expect(parseCostsRequest({ internalNotes: 5 })).toMatchObject({ ok: false, errors: { internalNotes: "invalid_notes" } });
    expect(parseCostsRequest({ internalNotes: "x".repeat(5001) })).toMatchObject({ ok: false });
    expect(parseCostsRequest({ action: "delete" })).toMatchObject({ ok: false, errors: { action: "invalid_action" } });
    expect(parseCostsRequest(null)).toMatchObject({ ok: false });
    expect(parseCostsRequest([1])).toMatchObject({ ok: false });
  });

  it("ignores unknown keys (they are never persisted)", () => {
    expect(parseCostsRequest({ hotelUsd: 1, finalizedAt: "2020-01-01", id: "x" })).toEqual({
      ok: true, action: "save", patch: { hotelUsd: 1 },
    });
  });

  it("reads finalize and reopen actions", () => {
    expect(parseCostsRequest({ action: "finalize" })).toMatchObject({ ok: true, action: "finalize" });
    expect(parseCostsRequest({ action: "reopen" })).toMatchObject({ ok: true, action: "reopen" });
  });
});

describe("missingForFinalize", () => {
  const full = { passedOnTaxesUsd: 0, transportationUsd: 1, hotelUsd: 2, activitiesUsd: 3, extrasUsd: 4 };
  it("needs the passed-on taxes and the four costs, each possibly 0", () => {
    expect(missingForFinalize(full)).toEqual([]);
    expect(missingForFinalize({ ...full, hotelUsd: null, extrasUsd: null })).toEqual(["hotelUsd", "extrasUsd"]);
  });
});
