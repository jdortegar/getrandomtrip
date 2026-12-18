import { countryLabel } from "@/lib/geo/countryOptions";

/** How far from the origin country the suggested cities may be. */
export const AVOID_CITY_SCOPES = [
  "national",
  "neighbors",
  "region",
  "world",
] as const;

export type AvoidCityScope = (typeof AVOID_CITY_SCOPES)[number];

/** A suggested city as generated and stored, in both site languages. */
export interface AvoidCity {
  /** ISO 3166-1 alpha-2 code. */
  countryCode: string;
  en: string;
  es: string;
}

/** A suggested city ready to render in one locale. */
export interface AvoidCityOption {
  city: string;
  country: string;
  countryCode: string;
  /** English names, so photo searches are the same in every locale. */
  imageCity: string;
  imageCountry: string;
  slug: string;
}

const MAX_VISIBLE_CITIES = 12;

/**
 * Shown when suggestions are unavailable (unknown origin, AI or network
 * failure), so the grid is never empty. World-famous cities only; this list
 * is not meant to grow per country.
 */
export const POPULAR_AVOID_CITIES: AvoidCity[] = [
  { countryCode: "FR", en: "Paris", es: "París" },
  { countryCode: "US", en: "New York", es: "Nueva York" },
  { countryCode: "JP", en: "Tokyo", es: "Tokio" },
  { countryCode: "GB", en: "London", es: "Londres" },
  { countryCode: "IT", en: "Rome", es: "Roma" },
  { countryCode: "ES", en: "Barcelona", es: "Barcelona" },
  { countryCode: "BR", en: "Rio de Janeiro", es: "Río de Janeiro" },
  { countryCode: "TH", en: "Bangkok", es: "Bangkok" },
  { countryCode: "AU", en: "Sydney", es: "Sídney" },
  { countryCode: "AE", en: "Dubai", es: "Dubái" },
  { countryCode: "AR", en: "Buenos Aires", es: "Buenos Aires" },
  { countryCode: "SG", en: "Singapore", es: "Singapur" },
  { countryCode: "MX", en: "Mexico City", es: "Ciudad de México" },
];

/**
 * Scope of the suggestions for an experience level. Accepts both id schemes
 * used in the app ("explora" / "modo-explora", "exploraPlus" /
 * "explora-plus", "atelier" / "atelier-getaway").
 */
export function avoidCityScope(level: string): AvoidCityScope {
  switch (level.toLowerCase()) {
    case "explora":
    case "modo-explora":
      return "neighbors";
    case "exploraplus":
    case "explora-plus":
      return "region";
    case "bivouac":
    case "atelier":
    case "atelier-getaway":
      return "world";
    default:
      return "national";
  }
}

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** True when `name` is this city in either language, ignoring case and accents. */
export function isSameAvoidCity(
  city: AvoidCity,
  name: string,
  countryCode: string | null,
): boolean {
  if (city.countryCode !== countryCode) return false;
  const target = normalizeName(name);
  return normalizeName(city.en) === target || normalizeName(city.es) === target;
}

/**
 * Cities to render: without the origin city, localized, at most 12. Falls back
 * to popular world cities when none are left.
 */
export function selectAvoidCities(
  cities: AvoidCity[],
  origin: {
    locale: string;
    originCity: string;
    originCountryCode: string | null;
  },
): AvoidCityOption[] {
  const withoutOrigin = (list: AvoidCity[]) =>
    list.filter(
      (city) =>
        !isSameAvoidCity(city, origin.originCity, origin.originCountryCode),
    );
  const suggested = withoutOrigin(cities);
  const visible = suggested.length
    ? suggested
    : withoutOrigin(POPULAR_AVOID_CITIES);
  const locale = origin.locale.startsWith("en") ? "en" : "es";

  return visible.slice(0, MAX_VISIBLE_CITIES).map((city) => ({
    city: city[locale],
    country: countryLabel(city.countryCode, locale),
    countryCode: city.countryCode,
    imageCity: city.en,
    imageCountry: countryLabel(city.countryCode, "en"),
    slug: `${city.countryCode}-${city.en}`.toLowerCase().replace(/\s+/g, "-"),
  }));
}
