import { resolveCountryCode } from "@/lib/geo/countryNameToCode";

/** Converts a stored country value (full name or code) to a 2-letter ISO code. */
export function normalizeCountryToCode(value: string | undefined | null): string {
  return resolveCountryCode(value) ?? "";
}
