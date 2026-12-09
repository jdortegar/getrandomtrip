import { isProductionDeployment } from "@/lib/deployment";
import { NextResponse } from "next/server";
import * as React from "react";

import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/helpers/sendMail";
import XsedDropNotification, {
  subjects as xsedDropNotificationSubjects,
} from "@/emails/XsedDropNotification";
import { COUNTRY_TIMEZONE_IDS } from "@/lib/xsed/country-tz";
import {
  DEFAULT_DROP_TIMEZONE,
  DROP_DAY_OF_WEEK,
  isInNotifySendWindow,
} from "@/lib/xsed/window";

// ─── Auth guard ───────────────────────────────────────────────────────────────

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization") ?? "";
  return auth === `Bearer ${secret}`;
}

/**
 * Zones a run checks before reading subscribers: every country zone, plus UTC
 * and the fixed-offset Etc/GMT±N zones (UTC-12 has no country of its own).
 */
const NOTIFY_PRECHECK_ZONES = [
  ...COUNTRY_TIMEZONE_IDS,
  "UTC",
  ...Array.from({ length: 27 }, (_, i) => i - 14)
    .filter((n) => n !== 0)
    .map((n) => `Etc/GMT${n > 0 ? "+" : ""}${n}`),
];

/** A subscriber gets one drop email per week; this covers retries and late runs. */
const RENOTIFY_AFTER_MS = 72 * 60 * 60 * 1000;

// ─── Email content ────────────────────────────────────────────────────────────

function buildEmail(locale: string | null): {
  subject: string;
  react: React.ReactElement;
} {
  const resolvedLocale: "es" | "en" = locale === "en" ? "en" : "es";
  return {
    subject: xsedDropNotificationSubjects[resolvedLocale],
    react: React.createElement(XsedDropNotification, {
      locale: resolvedLocale,
    }),
  };
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  if (!isProductionDeployment()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "true";

    const now = new Date();

    // Every zone's Sunday 17:50 falls on Sunday or Monday UTC (UTC+14 to
    // UTC-11), so other days have nothing to send (bypass with ?force=true).
    const utcDay = now.getUTCDay();
    const isSendDay =
      utcDay === DROP_DAY_OF_WEEK || utcDay === (DROP_DAY_OF_WEEK + 1) % 7;
    if (!force && !isSendDay) {
      return NextResponse.json({ skipped: "not drop day send hours" });
    }
    // Most runs have no zone at 17:50; skip them without waking the database.
    if (
      !force &&
      !NOTIFY_PRECHECK_ZONES.some((tz) => isInNotifySendWindow(tz, now))
    ) {
      return NextResponse.json({ skipped: "no timezone due" });
    }

    const candidates = await prisma.xsedNotificationSignup.findMany({
      where: {
        OR: [
          { lastNotifiedAt: null },
          { lastNotifiedAt: { lt: new Date(now.getTime() - RENOTIFY_AFTER_MS) } },
        ],
      },
      select: { id: true, email: true, locale: true, timezone: true },
    });

    // Each subscriber is emailed at 17:50 on Sunday in their own timezone.
    // Signups without a timezone default to Buenos Aires.
    const targets = force
      ? candidates
      : candidates.filter((u) =>
          isInNotifySendWindow(u.timezone ?? DEFAULT_DROP_TIMEZONE, now),
        );

    if (targets.length === 0) {
      return NextResponse.json({ sent: 0, total: 0 });
    }

    // Send emails (sequential to avoid rate limits)
    let sent = 0;
    const notifiedIds: string[] = [];

    for (const user of targets) {
      try {
        const { subject, react } = buildEmail(user.locale);
        await sendMail({ subject, to: user.email, content: { react } });
        notifiedIds.push(user.id);
        sent++;
      } catch (err) {
        console.error(`[xsed/notify] Failed to send to ${user.email}:`, err);
      }
    }

    // Stamp lastNotifiedAt only for successfully sent emails
    if (notifiedIds.length > 0) {
      await prisma.xsedNotificationSignup.updateMany({
        where: { id: { in: notifiedIds } },
        data: { lastNotifiedAt: now },
      });
    }

    console.log(
      `[xsed/notify] sent=${sent}/${targets.length}`,
    );

    return NextResponse.json({
      sent,
      total: targets.length,
    });
  } catch (err) {
    console.error("[xsed/notify] Unhandled error:", err);
    return NextResponse.json(
      { error: String(err instanceof Error ? err.message : err) },
      { status: 500 },
    );
  }
}
