import { describe, expect, it } from "vitest";
import {
  COUNTRY_TZ,
  countryToTimezone,
  isMultiTimezoneCountry,
  timezoneToCountry,
} from "../country-tz";
import { SUPPORTED_TIMEZONES, detectSupportedTimezone } from "../window";

/** Primary zones before XSED went worldwide; these must not move. */
const LATAM_PRIMARY: Record<string, string> = {
  AR: "America/Argentina/Buenos_Aires",
  BO: "America/La_Paz",
  BR: "America/Sao_Paulo",
  CL: "America/Santiago",
  CO: "America/Bogota",
  CR: "America/Costa_Rica",
  CU: "America/Havana",
  DO: "America/Santo_Domingo",
  EC: "America/Guayaquil",
  SV: "America/El_Salvador",
  GT: "America/Guatemala",
  HT: "America/Port-au-Prince",
  HN: "America/Tegucigalpa",
  JM: "America/Jamaica",
  MX: "America/Mexico_City",
  NI: "America/Managua",
  PA: "America/Panama",
  PY: "America/Asuncion",
  PE: "America/Lima",
  PR: "America/Puerto_Rico",
  UY: "America/Montevideo",
  VE: "America/Caracas",
};

describe("XSED counter countries", () => {
  it.each(SUPPORTED_TIMEZONES)(
    "maps supported zone %s to a supported country",
    (tz) => {
      const country = timezoneToCountry(tz);
      expect(country).toMatch(/^[A-Z]{2}$/);
      expect(Object.hasOwn(COUNTRY_TZ, country!)).toBe(true);
    },
  );

  it.each(Object.entries(LATAM_PRIMARY))(
    "keeps %s's primary zone %s",
    (country, tz) => {
      expect(countryToTimezone(country)).toBe(tz);
    },
  );

  it.each([
    ["US", "America/New_York"],
    ["CA", "America/Toronto"],
    ["ES", "Europe/Madrid"],
    ["GB", "Europe/London"],
    ["DE", "Europe/Berlin"],
    ["UA", "Europe/Kyiv"],
    ["RU", "Europe/Moscow"],
    ["JP", "Asia/Tokyo"],
    ["IN", "Asia/Kolkata"],
    ["AU", "Australia/Sydney"],
  ])("sells in %s with primary zone %s", (country, tz) => {
    expect(countryToTimezone(country)).toBe(tz);
    expect(countryToTimezone(country.toLowerCase())).toBe(tz);
  });

  it("covers every country in the IANA table", () => {
    expect(Object.keys(COUNTRY_TZ).length).toBeGreaterThanOrEqual(240);
  });

  it.each([
    ["America/Tijuana", "MX"],
    ["America/Mexico_City", "MX"],
    ["America/Argentina/Cordoba", "AR"],
    ["America/Los_Angeles", "US"],
    ["America/Toronto", "CA"],
    ["Europe/Paris", "FR"],
    ["Asia/Tokyo", "JP"],
    ["America/Manaus", "BR"],
    // Legacy names some browsers still report.
    ["Asia/Calcutta", "IN"],
    ["Europe/Kiev", "UA"],
    ["America/Buenos_Aires", "AR"],
    ["US/Pacific", "US"],
  ])("maps zone %s to %s", (tz, country) => {
    expect(timezoneToCountry(tz)).toBe(country);
  });

  it.each([null, "", "UTC", "Etc/UTC", "Mars/Olympus", "constructor", "__proto__"])(
    "has no country for zone %s",
    (tz) => {
      expect(timezoneToCountry(tz)).toBeNull();
    },
  );

  it.each(["", "ZZ", "USA", "constructor", "__proto__"])(
    "rejects invalid country %s",
    (country) => {
      expect(countryToTimezone(country)).toBeNull();
    },
  );

  it.each([
    ["US", true],
    ["MX", true],
    ["BR", true],
    ["AU", true],
    ["AR", false],
    ["FR", false],
    ["JP", false],
  ])("multi-offset country %s → %s", (country, multi) => {
    expect(isMultiTimezoneCountry(country)).toBe(multi);
  });
});

describe("detectSupportedTimezone", () => {
  it.each(["Europe/Paris", "America/Los_Angeles", "Asia/Kolkata", "Asia/Calcutta"])(
    "accepts the browser zone %s",
    (tz) => {
      const original = Intl.DateTimeFormat;
      // Only resolvedOptions().timeZone is read.
      (Intl as { DateTimeFormat: unknown }).DateTimeFormat = () => ({
        resolvedOptions: () => ({ timeZone: tz }),
      });
      try {
        expect(detectSupportedTimezone()).toBe(tz);
      } finally {
        (Intl as { DateTimeFormat: unknown }).DateTimeFormat = original;
      }
    },
  );
});
