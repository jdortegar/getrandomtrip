import { describe, expect, it } from "vitest";
import { isDestinationCountryCode } from "../destinationCountries";

describe("isDestinationCountryCode", () => {
  it("accepts destinations in and outside the Americas", () => {
    expect(isDestinationCountryCode("AR")).toBe(true);
    expect(isDestinationCountryCode("BR")).toBe(true);
    expect(isDestinationCountryCode("CO")).toBe(true);
    expect(isDestinationCountryCode("TT")).toBe(true);
    expect(isDestinationCountryCode("AU")).toBe(true);
  });

  it("rejects an unassigned code", () => {
    expect(isDestinationCountryCode("ZZ")).toBe(false);
  });

  it("rejects an empty string", () => {
    expect(isDestinationCountryCode("")).toBe(false);
  });

  it("is case-sensitive", () => {
    expect(isDestinationCountryCode("ar")).toBe(false);
  });

  it("rejects null", () => {
    expect(isDestinationCountryCode(null)).toBe(false);
  });

  it("rejects a number", () => {
    expect(isDestinationCountryCode(123)).toBe(false);
  });
});
