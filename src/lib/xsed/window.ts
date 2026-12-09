import { COUNTRY_TIMEZONE_IDS, timezoneToCountry } from "@/lib/xsed/country-tz";

// ─── Constants ────────────────────────────────────────────────────────────────

/**
 * Day of the week on which XSED drops occur.
 * 0 = Sunday, 1 = Monday, 2 = Tuesday, …, 6 = Saturday.
 */
export const DROP_DAY_OF_WEEK = 0; // Sunday

/** Local time (in the visitor's own timezone) when the booking window opens. */
export const LOCAL_WINDOW_START_HOUR = 18;

/** Local time (in the visitor's own timezone) when the booking window closes. */
export const LOCAL_WINDOW_END_HOUR = 22;

/** Timezone used before (or without) detecting a supported one. */
export const DEFAULT_DROP_TIMEZONE = "America/Argentina/Buenos_Aires";

/**
 * Every IANA zone that belongs to a country, legacy aliases included:
 * XSED is on sale in every country.
 */
export const SUPPORTED_TIMEZONES: readonly string[] = COUNTRY_TIMEZONE_IDS;

export type SupportedTimezone = string;

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Returns the calendar date, weekday (0=Sun) and hour in `tz`. */
function getLocalInfo(
  tz: string,
  date: Date,
): { calendarDate: string; weekday: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone: tz,
    weekday: "short",
    year: "numeric",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const part = (type: "year" | "month" | "day") =>
    parts.find((entry) => entry.type === type)!.value;
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    calendarDate: `${part("year").padStart(4, "0")}-${part("month")}-${part("day")}`,
    weekday: weekdayMap[wd] ?? 1,
    hour: Number(parts.find((p) => p.type === "hour")?.value ?? 0),
  };
}

/**
 * Returns the UTC offset of `tz` at `date` in fractional hours (positive = ahead of UTC).
 * Uses the sv-SE locale trick: format local time, parse as UTC, diff against real UTC.
 */
export function getUtcOffsetHours(tz: string, date: Date): number {
  const s = new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  // sv-SE gives "YYYY-MM-DD HH:MM"
  const [datePart, timePart] = s.split(" ");
  const [y, mo, d] = (datePart ?? "").split("-").map(Number);
  const [h, mi] = (timePart ?? "").split(":").map(Number);
  const localAsUtc = Date.UTC(y!, mo! - 1, d!, h!, mi!, 0);
  return (localAsUtc - date.getTime()) / 3_600_000;
}

/**
 * Finds the UTC `Date` that represents `targetHour`:00:00 local time in `tz`
 * on the nearest upcoming DROP_DAY_OF_WEEK (0 days ahead if today is the drop
 * day and the target hour hasn't passed yet; 7 days ahead otherwise).
 */
function getNextDropDayLocalHour(
  tz: string,
  targetHour: number,
  now = new Date(),
): Date {
  // Anchor arithmetic to the local date, even when UTC is already Monday.
  const { calendarDate, weekday, hour } = getLocalInfo(tz, now);
  const noonUTC = new Date(`${calendarDate}T12:00:00Z`);

  // Hours >= 24 mean the target rolls into the next calendar day (e.g. 24 = midnight).
  const overflowDays = Math.floor(targetHour / 24);
  const actualHour = targetHour % 24;
  const targetDay = (DROP_DAY_OF_WEEK + overflowDays) % 7;

  let daysUntilDrop = (targetDay - weekday + 7) % 7;
  if (daysUntilDrop === 0 && hour >= actualHour) daysUntilDrop = 7;

  noonUTC.setUTCDate(noonUTC.getUTCDate() + daysUntilDrop);

  // Resolve the offset after selecting the week, since DST may change by then.
  const offsetHours = getUtcOffsetHours(tz, noonUTC);
  // actualHour local = actualHour - offsetHours UTC. Offsets can be fractional
  // (India +5:30, Nepal +5:45), so add milliseconds rather than whole hours.
  const localMidnightAsUtc = new Date(noonUTC);
  localMidnightAsUtc.setUTCHours(0, 0, 0, 0);
  return new Date(
    localMidnightAsUtc.getTime() + (actualHour - offsetHours) * 3_600_000,
  );
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * CLIENT-ONLY.
 * Returns the browser's IANA timezone if it belongs to a country, otherwise null.
 */
export function detectSupportedTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timezoneToCountry(tz) ? tz : null;
  } catch {
    return null;
  }
}

/**
 * Shared (client + server).
 * Returns true if it is currently drop-day 18:00–22:00 local time in `tz`.
 */
export function isLocalWindowOpen(tz: string, date = new Date()): boolean {
  const { weekday, hour } = getLocalInfo(tz, date);
  return (
    weekday === DROP_DAY_OF_WEEK &&
    hour >= LOCAL_WINDOW_START_HOUR &&
    hour < LOCAL_WINDOW_END_HOUR
  );
}

/**
 * CLIENT-ONLY.
 * Returns 'open' if the booking window is currently open for the user's detected timezone,
 * 'waiting' otherwise (including if the timezone is not supported).
 */
export function getPhase(): "open" | "waiting" {
  const tz = detectSupportedTimezone();
  if (!tz) return "waiting";
  return isLocalWindowOpen(tz) ? "open" : "waiting";
}

/**
 * Shared (client + server).
 * Returns the UTC Date that the countdown should target:
 *   - If window is open  → end of current window (drop-day 22:00 local)
 *   - If window is closed → start of next window  (drop-day 18:00 local)
 *
 * Falls back to 'America/Argentina/Buenos_Aires' if `tz` is null/empty.
 */
export function getCountdownTarget(tz: string | null, now = new Date()): Date {
  const resolvedTz = tz ?? DEFAULT_DROP_TIMEZONE;
  if (isLocalWindowOpen(resolvedTz, now)) {
    return getNextDropDayLocalHour(resolvedTz, LOCAL_WINDOW_END_HOUR, now);
  }
  return getNextDropDayLocalHour(resolvedTz, LOCAL_WINDOW_START_HOUR, now);
}

/**
 * Shared (client + server).
 * Short label of the drop day the countdown targets, in `tz`
 * (e.g. "domingo 1 nov" / "Sunday 1 Nov"). Today while the window is still ahead or open.
 */
export function formatNextDropDay(
  tz: string | null,
  locale: string,
  now = new Date(),
): string {
  const resolvedTz = tz ?? DEFAULT_DROP_TIMEZONE;
  const parts = new Intl.DateTimeFormat(
    locale.startsWith("en") ? "en-GB" : "es",
    { day: "numeric", month: "short", timeZone: resolvedTz, weekday: "long" },
  ).formatToParts(getCountdownTarget(resolvedTz, now));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value.replace(".", "") ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

/** One formatter per zone: the notify cron checks every zone on each run. */
const notifyFormatters = new Map<string, Intl.DateTimeFormat | null>();
function notifyFormatter(tz: string): Intl.DateTimeFormat | null {
  if (!notifyFormatters.has(tz)) {
    let formatter: Intl.DateTimeFormat | null = null;
    try {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      });
    } catch {
      // Unknown zone: never in the send window.
    }
    notifyFormatters.set(tz, formatter);
  }
  return notifyFormatters.get(tz)!;
}

/** The drop email goes out this many minutes before the local window opens. */
export const NOTIFY_LEAD_MINUTES = 10;

/**
 * SERVER-ONLY.
 * True when it's drop day in `tz` and local time is within the
 * NOTIFY_LEAD_MINUTES before the window opens (17:50–17:59 for an 18:00 drop).
 * The notify cron runs at UTC minutes :05/:20/:35/:50, and every real UTC
 * offset is a multiple of 15 minutes, so exactly one run lands at 17:50
 * local in each zone. Unknown zones are never in the window.
 */
export function isInNotifySendWindow(tz: string, date = new Date()): boolean {
  const formatter = notifyFormatter(tz);
  if (!formatter) return false;
  const parts = formatter.formatToParts(date);
  const part = (type: "weekday" | "hour" | "minute") =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  if (weekdays.indexOf(part("weekday")) !== DROP_DAY_OF_WEEK) return false;
  const minuteOfDay = Number(part("hour")) * 60 + Number(part("minute"));
  const opensAt = LOCAL_WINDOW_START_HOUR * 60;
  return minuteOfDay >= opensAt - NOTIFY_LEAD_MINUTES && minuteOfDay < opensAt;
}
