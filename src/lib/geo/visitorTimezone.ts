import { countryFromHeaders } from "@/lib/currency/geo";
import { countryToTimezone, timezoneToCountry } from "@/lib/xsed/country-tz";
import { DEFAULT_DROP_TIMEZONE } from "@/lib/xsed/window";

/** The `timezone` Netlify reports in its base64 JSON `x-nf-geo` header, if any. */
function geoTimezone(headers: Headers): string | null {
  const geo = headers.get("x-nf-geo");
  if (!geo) return null;
  try {
    const parsed = JSON.parse(Buffer.from(geo, "base64").toString("utf8"));
    return typeof parsed?.timezone === "string" ? parsed.timezone : null;
  } catch {
    return null;
  }
}

/**
 * The visitor's IANA zone for server-side XSED window checks: Netlify's geo
 * zone when it belongs to the request's country (so Los Angeles gets Pacific
 * time, not New York's), else the country's primary zone, else Buenos Aires
 * (local dev has no geo headers).
 */
export function visitorTimezoneFromHeaders(headers: Headers): string {
  const country = countryFromHeaders(headers);
  const zone = geoTimezone(headers);
  const zoneCountry = timezoneToCountry(zone);
  if (zone && zoneCountry && (!country || zoneCountry === country)) return zone;
  return (country && countryToTimezone(country)) || DEFAULT_DROP_TIMEZONE;
}
