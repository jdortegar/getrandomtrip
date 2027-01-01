import { expect, it } from "vitest";
import { MAX_BLOG_DESTINATIONS, addBlogDestination, normalizeBlogDestinations } from "../destinations";

it("keeps valid places once, trimmed, whatever the accents", () => {
  expect(
    normalizeBlogDestinations([
      { city: " Córdoba ", countryCode: "AR", extra: 1 },
      { city: "cordoba", countryCode: "AR" },
      { city: "Córdoba", countryCode: "ES" },
      { city: "", countryCode: "JP" },
      { city: "Nowhere", countryCode: "XX" },
      { city: 5, countryCode: "CL" },
      "AR",
      null,
    ]),
  ).toEqual([
    { city: "Córdoba", countryCode: "AR" },
    { city: "Córdoba", countryCode: "ES" },
    { countryCode: "JP" },
    { countryCode: "CL" },
  ]);
});

it.each([undefined, null, "AR", {}])("reads %j as no destinations", (value) => {
  expect(normalizeBlogDestinations(value)).toEqual([]);
});

it("adds a place and says why when it cannot", () => {
  const salta = { city: "Salta", countryCode: "AR" };
  expect(addBlogDestination([], salta)).toEqual({ destinations: [salta], ok: true });
  expect(addBlogDestination([salta], { city: "salta", countryCode: "AR" })).toEqual({ ok: false, reason: "duplicate" });
  const full = Array.from({ length: MAX_BLOG_DESTINATIONS }, (_, i) => ({ city: `City ${i}`, countryCode: "AR" }));
  expect(addBlogDestination(full, salta)).toEqual({ ok: false, reason: "limit" });
  expect(normalizeBlogDestinations([...full, salta])).toEqual(full);
});
