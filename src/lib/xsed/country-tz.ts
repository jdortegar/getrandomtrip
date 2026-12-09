import {
  COUNTRY_ZONES,
  MULTI_OFFSET_COUNTRIES,
  ZONE_ALIASES,
} from "@/lib/geo/countryTimezones.generated";

/**
 * Primary zone where zone.tab's first zone (it lists zones geographically)
 * isn't the most populated one.
 */
const PRIMARY_ZONE_OVERRIDES: Record<string, string> = {
  AU: "Australia/Sydney",
  BR: "America/Sao_Paulo",
  CA: "America/Toronto",
  RU: "Europe/Moscow",
  UA: "Europe/Kyiv",
};

/**
 * ISO 3166-1 alpha-2 country code → its primary (most populated) IANA zone,
 * for every country in the IANA table: XSED sells everywhere.
 * This is also the shared automatic counter clock for everyone in that country,
 * independent of the visitor-local countdown, and the server-side fallback
 * when a visitor's own zone is unknown.
 */
export const COUNTRY_TZ: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(COUNTRY_ZONES).map(([country, zones]) => [
    country,
    PRIMARY_ZONE_OVERRIDES[country] ?? zones[0]!,
  ]),
);

/** Returns the primary IANA zone for `country` (ISO alpha-2), or null if unknown. */
export function countryToTimezone(country: string): string | null {
  const code = country.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) && Object.hasOwn(COUNTRY_TZ, code)
    ? COUNTRY_TZ[code]!
    : null;
}

const TIMEZONE_COUNTRY: Readonly<Record<string, string>> = (() => {
  const map: Record<string, string> = {};
  for (const [country, zones] of Object.entries(COUNTRY_ZONES)) {
    for (const zone of zones) map[zone] = country;
  }
  // Legacy names (Asia/Calcutta, US/Pacific…) resolve through the zone they
  // link to; a name zone.tab already assigns keeps its own country.
  for (const [alias, target] of Object.entries(ZONE_ALIASES)) {
    if (!Object.hasOwn(map, alias) && Object.hasOwn(map, target)) {
      map[alias] = map[target]!;
    }
  }
  return map;
})();

/** Every zone (including legacy aliases) that belongs to a country. */
export const COUNTRY_TIMEZONE_IDS: readonly string[] =
  Object.keys(TIMEZONE_COUNTRY);

/** Country of an IANA zone, or null for zones with no country (UTC, Etc/*…). */
export function timezoneToCountry(timezone: string | null): string | null {
  return timezone && Object.hasOwn(TIMEZONE_COUNTRY, timezone)
    ? TIMEZONE_COUNTRY[timezone]!
    : null;
}

const MULTI_OFFSET = new Set(MULTI_OFFSET_COUNTRIES);

/**
 * True when the country spans zones with different UTC offsets, so its primary
 * zone is only a best guess. Argentina's provincial zones all share UTC-3, so
 * Buenos Aires is exact for every Argentine departure.
 */
export function isMultiTimezoneCountry(country: string): boolean {
  return MULTI_OFFSET.has(country.trim().toUpperCase());
}
