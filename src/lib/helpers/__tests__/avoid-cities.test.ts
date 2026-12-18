import { describe, expect, it } from "vitest";
import {
  avoidCityScope,
  POPULAR_AVOID_CITIES,
  selectAvoidCities,
} from "../avoid-cities";

describe("avoidCityScope", () => {
  it.each([
    ["essenza", "national"],
    ["explora", "neighbors"],
    ["modo-explora", "neighbors"],
    ["exploraPlus", "region"],
    ["explora-plus", "region"],
    ["bivouac", "world"],
    ["atelier", "world"],
    ["atelier-getaway", "world"],
    ["unknown", "national"],
  ])("maps level %s to the %s scope", (level, scope) => {
    expect(avoidCityScope(level)).toBe(scope);
  });
});

describe("selectAvoidCities", () => {
  const cities = [
    { countryCode: "AU", en: "Sydney", es: "Sídney" },
    { countryCode: "AU", en: "Melbourne", es: "Melbourne" },
    { countryCode: "NZ", en: "Auckland", es: "Auckland" },
  ];

  it("leaves out the origin city in either language, ignoring accents and case", () => {
    for (const originCity of ["Sydney", "sídney"]) {
      const names = selectAvoidCities(cities, {
        locale: "en",
        originCity,
        originCountryCode: "AU",
      }).map((c) => c.city);
      expect(names).toEqual(["Melbourne", "Auckland"]);
    }
  });

  it("keeps a city that only shares its name with the origin", () => {
    const result = selectAvoidCities(
      [{ countryCode: "CL", en: "Cordoba", es: "Córdoba" }],
      { locale: "es", originCity: "Córdoba", originCountryCode: "AR" },
    );
    expect(result).toHaveLength(1);
  });

  it("localizes city and country names", () => {
    const [city] = selectAvoidCities([cities[2]], {
      locale: "es",
      originCity: "",
      originCountryCode: null,
    });
    expect(city).toMatchObject({
      city: "Auckland",
      country: "Nueva Zelanda",
      imageCountry: "New Zealand",
    });
  });

  it("falls back to popular cities when nothing is left", () => {
    const result = selectAvoidCities(
      [{ countryCode: "SG", en: "Singapore", es: "Singapur" }],
      { locale: "en", originCity: "Singapore", originCountryCode: "SG" },
    );
    expect(result).toHaveLength(12);
    expect(result.map((c) => c.city)).not.toContain("Singapore");
  });

  it("returns at most 12 cities", () => {
    expect(POPULAR_AVOID_CITIES.length).toBeGreaterThan(12);
    expect(
      selectAvoidCities(POPULAR_AVOID_CITIES, {
        locale: "en",
        originCity: "Paris",
        originCountryCode: "FR",
      }),
    ).toHaveLength(12);
  });
});
