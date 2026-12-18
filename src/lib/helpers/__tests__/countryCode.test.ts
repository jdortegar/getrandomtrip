import { expect, it } from "vitest";
import { normalizeCountryToCode } from "../countryCode";

it.each([
  ["Australia", "AU"],
  ["au", "AU"],
  ["Alemania", "DE"],
  ["Argentina", "AR"],
  ["ar", "AR"],
  ["México", "MX"],
  ["Narnia", ""],
  ["", ""],
  [null, ""],
])("normalizes %s to %s", (value, code) => {
  expect(normalizeCountryToCode(value)).toBe(code);
});
