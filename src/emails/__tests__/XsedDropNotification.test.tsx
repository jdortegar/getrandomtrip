import { render } from "@react-email/components";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { config } from "../../../netlify/functions/xsed-notify";
import { COUNTRY_TIMEZONE_IDS } from "@/lib/xsed/country-tz";
import {
  isInNotifySendWindow,
  LOCAL_WINDOW_START_HOUR,
  NOTIFY_LEAD_MINUTES,
} from "@/lib/xsed/window";
import XsedDropNotification, { subjects } from "../XsedDropNotification";

const leadMinutes = NOTIFY_LEAD_MINUTES;

describe("XSED drop email timing", () => {
  it("is sent 10 minutes before the window opens (17:50 for an 18:00 drop)", () => {
    expect(leadMinutes).toBe(10);
    expect(LOCAL_WINDOW_START_HOUR).toBe(18);
    // Sunday 20:50 UTC = 17:50 in Buenos Aires; 20:40 UTC = 17:40 is too early.
    expect(isInNotifySendWindow("America/Argentina/Buenos_Aires", new Date("2026-09-27T20:50:00Z"))).toBe(true);
    expect(isInNotifySendWindow("America/Argentina/Buenos_Aires", new Date("2026-09-27T20:40:00Z"))).toBe(false);
  });

  it("reaches every zone exactly once, at its local Sunday 17:50–17:59", () => {
    const [minutes, , , , days] = String(config.schedule).split(" ");
    expect(days).toBe("0,1");
    // Every run of one drop week: Sunday 2026-12-13 and Monday 2026-12-14 UTC.
    const runs = [0, 1].flatMap((day) =>
      Array.from({ length: 24 }, (_, hour) =>
        minutes!.split(",").map((minute) =>
          new Date(Date.UTC(2026, 11, 13 + day, hour, Number(minute))),
        ),
      ).flat(),
    );
    const misses = COUNTRY_TIMEZONE_IDS.filter(
      (tz) => runs.filter((run) => isInNotifySendWindow(tz, run)).length !== 1,
    );
    expect(misses).toEqual([]);
  });

  it.each([
    ["es", `${leadMinutes} minutos`],
    ["en", `${leadMinutes} minutes`],
  ] as const)("promises the real lead time in the %s subject and body", async (locale, phrase) => {
    const html = await render(<XsedDropNotification locale={locale} />);
    expect(subjects[locale]).toContain(phrase);
    expect(html).toContain(phrase);
    expect(html).not.toMatch(/\b(?!10\b)\d+ (minutos|minutes)/);
  });
});
