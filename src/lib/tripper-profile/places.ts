import { countryLabel, countryOptions } from "@/lib/geo/countryOptions";
import { createProfileItemId, hasProfilePlace } from "@/lib/helpers/tripperProfileEditor";
import { normalizeWords } from "@/lib/tripper-profile/suggestions";
import type { CityResult } from "@/lib/geo/types";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import type { TripperProfileStoredPlace } from "@/types/tripperProfile";

type AddPlaceResult =
  | { ok: false; reason: "duplicate" | "duplicateCountry" | "pickCity" }
  | { ok: true; places: TripperProfileStoredPlace[] };

/** A country without cities is one place with an empty city. No coordinates: a pin is never invented. */
function newPlace(countryCode: string, city = ""): TripperProfileStoredPlace {
  return { city, coordinates: null, countryCode, id: createProfileItemId("place"), isLocalExpert: false };
}

export function addProfilePlace(
  places: TripperProfileStoredPlace[],
  countryCode: string,
  typedCity: string,
  selected?: CityResult,
  editingId?: string,
): AddPlaceResult {
  const city = typedCity.trim();
  if ((city || editingId) && (!selected || selected.countryCode !== countryCode ||
      selected.name.slice(0, TRIPPER_PROFILE_TEXT_LIMITS.city).trim() !== city)) {
    return { ok: false, reason: "pickCity" };
  }
  const existing = editingId ? places.find((place) => place.id === editingId) : undefined;
  if (editingId && !existing) return { ok: false, reason: "pickCity" };
  const candidates = places.filter((place) => place.id !== editingId);
  if (!city && candidates.some((place) => place.countryCode === countryCode)) {
    return { ok: false, reason: "duplicateCountry" };
  }
  if (hasProfilePlace(candidates, countryCode, city)) return { ok: false, reason: "duplicate" };
  const replacement = {
    ...newPlace(countryCode, city),
    ...(existing ? { id: existing.id, isLocalExpert: existing.isLocalExpert } : {}),
  };
  const others = places.filter((place) => place.countryCode !== countryCode || place.city);
  return {
    ok: true,
    places: existing
      ? others.map((place) => place.id === existing.id ? replacement : place)
      : [...others, replacement],
  };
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
