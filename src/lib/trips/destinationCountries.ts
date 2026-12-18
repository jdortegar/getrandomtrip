import { isIsoCountryCode } from "@/lib/geo/countryOptions";

/**
 * "country" on a TripDocument is the document's DESTINATION country: trips can
 * go anywhere, so any ISO 3166-1 alpha-2 code is valid. Case-sensitive.
 */
export function isDestinationCountryCode(value: unknown): value is string {
  return isIsoCountryCode(value);
}
