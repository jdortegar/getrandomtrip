import { describe, expect, it } from "vitest";
import {
  formatNextDropDay,
  getCountdownTarget,
  isInNotifySendWindow,
  isLocalWindowOpen,
} from "../window";

const BUENOS_AIRES = "America/Argentina/Buenos_Aires"; // UTC-3

describe("XSED drop window (Sunday 18:00–22:00 local)", () => {
  it.each([
    ["2026-09-27T20:59:00Z", false], // 17:59 local
    ["2026-09-27T21:00:00Z", true], // 18:00 local
    ["2026-09-28T00:59:00Z", true], // 21:59 local
    ["2026-09-28T01:00:00Z", false], // 22:00 local
  ])("at %s the Buenos Aires window open is %s", (iso, open) => {
    expect(isLocalWindowOpen(BUENOS_AIRES, new Date(iso))).toBe(open);
  });

  it("counts down to 18:00 local while closed and to 22:00 local while open", () => {
    expect(
      getCountdownTarget(BUENOS_AIRES, new Date("2026-09-27T15:00:00Z")),
    ).toEqual(new Date("2026-09-27T21:00:00Z"));
    expect(
      getCountdownTarget(BUENOS_AIRES, new Date("2026-09-27T22:00:00Z")),
    ).toEqual(new Date("2026-09-28T01:00:00Z"));
  });

  it.each([
    [BUENOS_AIRES, "2026-09-27T03:00:00Z", "2026-09-27T21:00:00Z"],
    [BUENOS_AIRES, "2026-09-28T00:59:59Z", "2026-09-28T01:00:00Z"],
    [BUENOS_AIRES, "2026-09-28T01:00:00Z", "2026-10-04T21:00:00Z"],
    ["America/Mexico_City", "2026-09-28T03:59:59Z", "2026-09-28T04:00:00Z"],
    ["America/Mexico_City", "2026-09-28T04:00:00Z", "2026-10-05T00:00:00Z"],
    ["America/Santiago", "2026-08-31T02:00:00Z", "2026-09-06T21:00:00Z"],
    ["America/Tijuana", "2026-10-26T05:00:00Z", "2026-11-02T02:00:00Z"],
    [BUENOS_AIRES, "2026-12-28T01:00:00Z", "2027-01-03T21:00:00Z"],
  ])("keeps the local Sunday target in %s at %s", (tz, instant, target) => {
    expect(getCountdownTarget(tz, new Date(instant))).toEqual(new Date(target));
  });
});

describe("getCountdownTarget in zones with half- and quarter-hour offsets", () => {
  it.each([
    ["Asia/Kolkata", "2026-12-13T12:30:00.000Z"], // 18:00 IST (UTC+5:30)
    ["Asia/Kathmandu", "2026-12-13T12:15:00.000Z"], // 18:00 (UTC+5:45)
    ["America/St_Johns", "2026-12-13T21:30:00.000Z"], // 18:00 NST (UTC-3:30)
    ["Australia/Adelaide", "2026-12-13T07:30:00.000Z"], // 18:00 ACDT (UTC+10:30)
    ["America/Argentina/Buenos_Aires", "2026-12-13T21:00:00.000Z"],
  ])("targets 18:00 local Sunday in %s", (tz, iso) => {
    expect(getCountdownTarget(tz, new Date("2026-12-08T12:00:00Z")).toISOString()).toBe(iso);
  });

  it("targets 22:00 local while the Kolkata window is open", () => {
    // 19:00 IST on Sunday.
    expect(getCountdownTarget("Asia/Kolkata", new Date("2026-12-13T13:30:00Z")).toISOString()).toBe(
      "2026-12-13T16:30:00.000Z",
    );
  });
});

describe("isInNotifySendWindow (drop email in the 10 minutes before 18:00 local Sunday)", () => {
  it.each([
    ["America/Argentina/Buenos_Aires", "2026-09-27T20:50:00Z"], // 17:50 Sunday
    ["America/Argentina/Buenos_Aires", "2026-09-27T20:59:00Z"], // 17:59, still before opening
    ["America/Tijuana", "2026-09-28T00:50:00Z"], // Sunday 17:50 PDT (Monday UTC)
    ["America/Los_Angeles", "2026-12-14T01:50:00Z"], // Sunday 17:50 PST
    ["America/New_York", "2026-12-13T22:50:00Z"], // Sunday 17:50 EST
    ["Europe/Madrid", "2026-12-13T16:50:00Z"], // Sunday 17:50 CET
    ["Asia/Kolkata", "2026-12-13T12:20:00Z"], // Sunday 17:50 IST (UTC+5:30)
    ["Asia/Kathmandu", "2026-12-13T12:05:00Z"], // Sunday 17:50 (UTC+5:45)
    ["America/St_Johns", "2026-12-13T21:20:00Z"], // Sunday 17:50 (UTC-3:30)
    ["Pacific/Kiritimati", "2026-12-13T03:50:00Z"], // Sunday 17:50 (UTC+14)
    ["Pacific/Pago_Pago", "2026-12-14T04:50:00Z"], // Sunday 17:50 (UTC-11)
  ])("emails %s at %s", (tz, iso) => {
    expect(isInNotifySendWindow(tz, new Date(iso))).toBe(true);
  });

  it.each([
    ["America/Argentina/Buenos_Aires", "2026-09-27T20:45:00Z"], // 17:45, too early
    ["America/Argentina/Buenos_Aires", "2026-09-27T21:00:00Z"], // 18:00, already open
    ["Europe/Madrid", "2026-12-14T16:50:00Z"], // Monday 17:50
    ["Europe/Madrid", "2026-12-12T16:50:00Z"], // Saturday 17:50
    ["Not/A_Zone", "2026-12-13T16:50:00Z"], // unknown zone
  ])("does not email %s at %s", (tz, iso) => {
    expect(isInNotifySendWindow(tz, new Date(iso))).toBe(false);
  });
});

describe("formatNextDropDay", () => {
  it.each([
    // Wednesday 28 Oct → the coming Sunday.
    ["2026-10-28T15:00:00Z", "es", "domingo 1 nov"],
    ["2026-10-28T15:00:00Z", "en", "Sunday 1 Nov"],
    // Sunday before 18:00 local → today's drop.
    ["2026-11-01T20:00:00Z", "es", "domingo 1 nov"],
    // Sunday inside the 18:00–22:00 window → still today's drop.
    ["2026-11-01T22:00:00Z", "es", "domingo 1 nov"],
    // Sunday after 22:00 local → next week's drop.
    ["2026-11-02T02:00:00Z", "es", "domingo 8 nov"],
  ])("at %s (%s) labels %s", (iso, locale, expected) => {
    expect(formatNextDropDay(BUENOS_AIRES, locale, new Date(iso))).toBe(
      expected,
    );
  });

  it("falls back to Buenos Aires when the timezone is unknown", () => {
    const now = new Date("2026-10-28T15:00:00Z");
    expect(formatNextDropDay(null, "es", now)).toBe(
      formatNextDropDay(BUENOS_AIRES, "es", now),
    );
  });
});
