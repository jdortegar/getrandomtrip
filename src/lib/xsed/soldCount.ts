import { findCountryByName } from "@/lib/data/shared/countries";
import { getCountryCode } from "@/lib/helpers/flags";
import { countryToTimezone, timezoneToCountry } from "@/lib/xsed/country-tz";
import {
  DROP_DAY_OF_WEEK,
  LOCAL_WINDOW_END_HOUR,
  LOCAL_WINDOW_START_HOUR,
} from "@/lib/xsed/window";

/** Legacy origins are localized names or ISO codes, not an immutable market key. */
export function countCountryTrips(
  trips: ReadonlyArray<{ originCountry: string }>,
  country: string,
): number {
  return trips.filter(({ originCountry }) => {
    const code =
      findCountryByName(originCountry)?.code ?? getCountryCode(originCountry);
    return code === country && countryToTimezone(code) !== null;
  }).length;
}

/**
 * Display-only progression, not a paid-sales count or a capacity reservation.
 * Real sales are one stock per country; the automatic increments run on the
 * visitor's own clock (`visitorTimeZone`, when it belongs to `country`), so
 * every visitor's bar starts from the real count at their local 18:00.
 * Otherwise the country's primary zone is used.
 */
export function computeDisplayedSold(
  realCount: number,
  totalSlots: number,
  country: string,
  now: Date,
  visitorTimeZone?: string | null,
): number {
  const primaryZone = countryToTimezone(country);
  if (!primaryZone) throw new Error("Unsupported XSED country");
  const ownZone =
    visitorTimeZone &&
    timezoneToCountry(visitorTimeZone) === country.trim().toUpperCase();
  const timeZone = ownZone ? visitorTimeZone : primaryZone;
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hourCycle: "h23",
    minute: "numeric",
    timeZone,
    weekday: "short",
  }).formatToParts(now);
  const value = (type: "hour" | "minute" | "weekday") =>
    parts.find((part) => part.type === type)!.value;
  const dropDay = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
    DROP_DAY_OF_WEEK
  ];
  const elapsedMinutes =
    value("weekday") === dropDay
      ? Number(value("hour")) * 60 +
        Number(value("minute")) -
        LOCAL_WINDOW_START_HOUR * 60
      : 0;
  // Keep the full count after 22:00 until the end of the visitor's Sunday.
  // Never carry last week's automatic increments into an upcoming window.
  const windowMinutes = (LOCAL_WINDOW_END_HOUR - LOCAL_WINDOW_START_HOUR) * 60;
  const autoIncrements = Math.floor(
    Math.max(0, Math.min(windowMinutes, elapsedMinutes)) / 20,
  );
  return Math.min(totalSlots, realCount + autoIncrements);
}
