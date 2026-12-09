import { describe, expect, it } from "vitest";
import { visitorTimezoneFromHeaders } from "@/lib/geo/visitorTimezone";
import { isLocalWindowOpen } from "@/lib/xsed/window";

const nfGeo = (geo: object) =>
  Buffer.from(JSON.stringify(geo), "utf8").toString("base64");
const headers = (init: Record<string, string>) => new Headers(init);

describe("visitorTimezoneFromHeaders", () => {
  it("uses the visitor's own zone inside a multi-timezone country", () => {
    const h = headers({
      "x-country": "US",
      "x-nf-geo": nfGeo({ country: { code: "US" }, timezone: "America/Los_Angeles" }),
    });
    expect(visitorTimezoneFromHeaders(h)).toBe("America/Los_Angeles");
  });

  it("accepts a legacy zone name that belongs to the country", () => {
    const h = headers({
      "x-nf-geo": nfGeo({ country: { code: "US" }, timezone: "US/Pacific" }),
    });
    expect(visitorTimezoneFromHeaders(h)).toBe("US/Pacific");
  });

  it("ignores a zone from another country and uses the country's primary zone", () => {
    const h = headers({
      "x-country": "US",
      "x-nf-geo": nfGeo({ country: { code: "US" }, timezone: "Europe/Paris" }),
    });
    expect(visitorTimezoneFromHeaders(h)).toBe("America/New_York");
  });

  it.each([
    ["JP", "Asia/Tokyo"],
    ["ES", "Europe/Madrid"],
    ["AR", "America/Argentina/Buenos_Aires"],
  ])("falls back to %s's primary zone without a geo zone", (country, tz) => {
    expect(visitorTimezoneFromHeaders(headers({ "x-country": country }))).toBe(tz);
  });

  it.each([
    [{}],
    [{ "x-nf-geo": "not-base64-json" }],
    [{ "x-country": "ZZ" }],
  ])("defaults to Buenos Aires when nothing usable arrives (%j)", (init) => {
    expect(visitorTimezoneFromHeaders(headers(init))).toBe(
      "America/Argentina/Buenos_Aires",
    );
  });
});

describe("booking window in the visitor's own time (one stock, local window)", () => {
  const la = headers({
    "x-country": "US",
    "x-nf-geo": nfGeo({ country: { code: "US" }, timezone: "America/Los_Angeles" }),
  });
  it("is closed at 16:00 on Sunday in Los Angeles, though open in New York", () => {
    const sunday1600Pacific = new Date("2026-12-14T00:00:00Z");
    expect(isLocalWindowOpen(visitorTimezoneFromHeaders(la), sunday1600Pacific)).toBe(false);
    expect(isLocalWindowOpen("America/New_York", sunday1600Pacific)).toBe(true);
  });
  it("is open at 19:00 on Sunday in Los Angeles, though closed in New York", () => {
    const sunday1900Pacific = new Date("2026-12-14T03:00:00Z");
    expect(isLocalWindowOpen(visitorTimezoneFromHeaders(la), sunday1900Pacific)).toBe(true);
    expect(isLocalWindowOpen("America/New_York", sunday1900Pacific)).toBe(false);
  });
});
