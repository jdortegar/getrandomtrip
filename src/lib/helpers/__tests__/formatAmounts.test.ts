import { describe, expect, it } from "vitest";
import { formatPercent, formatUsd } from "../formatAmounts";

describe("formatUsd", () => {
  it("formats USD with the locale's currency style", () => {
    expect(formatUsd(1234.5, "en")).toBe(
      new Intl.NumberFormat("en", { currency: "USD", style: "currency" }).format(1234.5),
    );
    expect(formatUsd(1234.5, "es")).toBe(
      new Intl.NumberFormat("es", { currency: "USD", style: "currency" }).format(1234.5),
    );
  });

  it("can show the narrow $ symbol instead of US$", () => {
    expect(formatUsd(1234.5, "es-ES", { narrowSymbol: true })).toBe(
      new Intl.NumberFormat("es-ES", { currency: "USD", currencyDisplay: "narrowSymbol", style: "currency" }).format(1234.5),
    );
    expect(formatUsd(1234.5, "es-ES", { narrowSymbol: true })).not.toContain("US$");
  });
});

describe("formatPercent", () => {
  it("formats a fraction as a percentage with up to 2 decimals", () => {
    expect(formatPercent(0.15, "en")).toBe("15%");
    expect(formatPercent(0.12345, "en")).toBe("12.35%");
    expect(formatPercent(0.125, "es")).toBe(
      new Intl.NumberFormat("es", { maximumFractionDigits: 2, style: "percent" }).format(0.125),
    );
  });
});
