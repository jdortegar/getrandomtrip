import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { isIsoCountryCode } from "@/lib/geo/countryOptions";
import { normalizeWords } from "@/lib/tripper-profile/suggestions";
import type { BlogDestination } from "@/types/blog";

export const MAX_BLOG_DESTINATIONS = 10;

type AddDestinationResult =
  | { ok: false; reason: "duplicate" | "limit" }
  | { ok: true; destinations: BlogDestination[] };

function isSamePlace(a: BlogDestination, b: BlogDestination): boolean {
  return a.countryCode === b.countryCode && normalizeWords(a.city ?? "") === normalizeWords(b.city ?? "");
}

/** Reads untrusted or stored destinations: valid countries only, each place once. */
export function normalizeBlogDestinations(value: unknown): BlogDestination[] {
  if (!Array.isArray(value)) return [];
  const destinations: BlogDestination[] = [];
  for (const item of value as ({ city?: unknown; countryCode?: unknown } | null)[]) {
    if (!isIsoCountryCode(item?.countryCode)) continue;
    const city = typeof item.city === "string" ? item.city.trim().slice(0, TRIPPER_PROFILE_TEXT_LIMITS.city) : "";
    const destination = { ...(city ? { city } : {}), countryCode: item.countryCode };
    if (!destinations.some((other) => isSamePlace(other, destination))) destinations.push(destination);
  }
  return destinations.slice(0, MAX_BLOG_DESTINATIONS);
}

export function addBlogDestination(destinations: BlogDestination[], added: BlogDestination): AddDestinationResult {
  if (destinations.some((other) => isSamePlace(other, added))) return { ok: false, reason: "duplicate" };
  if (destinations.length >= MAX_BLOG_DESTINATIONS) return { ok: false, reason: "limit" };
  return { destinations: normalizeBlogDestinations([...destinations, added]), ok: true };
}
