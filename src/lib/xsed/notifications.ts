import { hasLocale } from "@/lib/i18n/config";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface XsedNotificationInput {
  email: string;
  locale: string | null;
  timezone: string | null;
}

/** IANA names are short; anything longer, or unknown to Intl, is dropped. */
const MAX_TIMEZONE_LENGTH = 64;

function isUsableTimezone(timezone: unknown): timezone is string {
  if (
    typeof timezone !== "string" ||
    timezone.length === 0 ||
    timezone.length > MAX_TIMEZONE_LENGTH
  ) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function parseXsedNotificationBody(
  body: unknown,
): XsedNotificationInput | null {
  if (
    !body ||
    typeof body !== "object" ||
    !("email" in body) ||
    typeof (body as { email?: unknown }).email !== "string"
  ) {
    return null;
  }

  const { email, locale, timezone } = body as {
    email: string;
    locale?: unknown;
    timezone?: unknown;
  };
  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) return null;

  const normalizedLocale =
    typeof locale === "string" && hasLocale(locale) ? locale : null;

  const normalizedTimezone = isUsableTimezone(timezone) ? timezone : null;

  return {
    email: normalizedEmail,
    locale: normalizedLocale,
    timezone: normalizedTimezone,
  };
}
