import { countryLabel, countryOptions } from "@/lib/geo/countryOptions";
import { createProfileItemId, hasProfilePlace } from "@/lib/helpers/tripperProfileEditor";
import { normalizeWords } from "@/lib/tripper-profile/suggestions";
import type { TripperProfileStoredPlace } from "@/types/tripperProfile";

type AddPlaceResult =
  | { ok: false; reason: "duplicate" | "duplicateCountry" }
  | { ok: true; places: TripperProfileStoredPlace[] };

/** A country without cities is one place with an empty city. No coordinates: a pin is never invented. */
function newPlace(countryCode: string, city = ""): TripperProfileStoredPlace {
  return { city, coordinates: null, countryCode, id: createProfileItemId("place"), isLocalExpert: false };
}

export function addProfilePlace(
  places: TripperProfileStoredPlace[],
  countryCode: string,
  typedCity: string,
): AddPlaceResult {
  const city = typedCity.trim();
  if (!city && places.some((place) => place.countryCode === countryCode)) {
    return { ok: false, reason: "duplicateCountry" };
  }
  if (hasProfilePlace(places, countryCode, city)) return { ok: false, reason: "duplicate" };
  const others = places.filter((place) => place.countryCode !== countryCode || place.city);
  return { ok: true, places: [...others, newPlace(countryCode, city)] };
}

/** Removing the last city keeps the country, which has its own way out. */
export function removeProfilePlace(places: TripperProfileStoredPlace[], id: string): TripperProfileStoredPlace[] {
  const removed = places.find((place) => place.id === id);
  if (!removed) return places;
  const isLast = !places.some((place) => place !== removed && place.countryCode === removed.countryCode);
  if (isLast && removed.city) {
    return places.map((place) => (place === removed ? newPlace(removed.countryCode) : place));
  }
  return places.filter((place) => place !== removed);
}

export function removeProfileCountry(
  places: TripperProfileStoredPlace[],
  countryCode: string,
): TripperProfileStoredPlace[] {
  return places.filter((place) => place.countryCode !== countryCode);
}

/** The country whose whole name was typed; empty when there is none. */
export function findCountryCode(typed: string, locale: string): string {
  const name = normalizeWords(typed);
  if (!name) return "";
  return countryOptions(locale).find(({ value }) => normalizeWords(countryLabel(value, locale)) === name)?.value ?? "";
}
