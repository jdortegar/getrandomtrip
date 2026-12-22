import { expect, it } from "vitest";
import { normalizeSlugInput, trimSlugInput } from "../slug";

it("lets a dashed URL be typed one character at a time", () => {
  let value = "";
  for (const char of "Juan P") value = normalizeSlugInput(value + char);
  expect(value).toBe("juan-p");
});

it("removes accents, repeated dashes and a leading dash", () => {
  expect(normalizeSlugInput("--José  Pérez")).toBe("jose-perez");
});

it("drops a trailing dash when saving", () => {
  expect(trimSlugInput(normalizeSlugInput("ana "))).toBe("ana");
});
