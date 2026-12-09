import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: { experience: { findUnique: vi.fn() } },
}));
const request = (query = "country=MX") =>
  new Request(`http://localhost/api/xsed/drops/23/sold-count?${query}`);
const context = { params: Promise.resolve({ slug: "23" }) };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-28T00:00:00Z"));
  vi.mocked(prisma.experience.findUnique).mockResolvedValue({
    maxSpots: 10,
    tripRequests: [
      { originCountry: "Argentina" },
      { originCountry: "MX" },
      { originCountry: "México" },
    ],
  } as never);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("country-scoped sold-count API", () => {
  it.each([
    "",
    "country=",
    "country=ZZ",
    "country=USA",
    "country=constructor",
    "country=__proto__",
    "country=Argentina",
  ])(
    "rejects missing or invalid country in %s before DB access",
    async (query) => {
      expect((await GET(request(query), context)).status).toBe(400);
      expect(prisma.experience.findUnique).not.toHaveBeenCalled();
    },
  );

  it("returns only the requested country's count without cross-request caching", async () => {
    const response = await GET(request(), context);
    expect(await response.json()).toEqual({
      country: "MX",
      displayedSold: 2,
      isSoldOut: false,
      totalSlots: 10,
    });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(prisma.experience.findUnique).toHaveBeenCalledWith({
      where: { slug: "23" },
      select: {
        maxSpots: true,
        tripRequests: {
          where: {
            status: {
              in: ["PENDING_PAYMENT", "COLLECTING", "CONFIRMED", "REVEALED", "COMPLETED"],
            },
          },
          select: { originCountry: true },
        },
      },
    });
  });

  it("counts a country outside Latin America (XSED sells everywhere)", async () => {
    vi.mocked(prisma.experience.findUnique).mockResolvedValue({
      maxSpots: 10,
      tripRequests: [{ originCountry: "US" }, { originCountry: "MX" }],
    } as never);
    const response = await GET(request("country=US"), context);
    expect(response.status).toBe(200);
    // 00:00 UTC is 20:00 Sunday in New York: 1 real sale + 6 automatic
    // increments (one per 20 minutes since 18:00) on the US clock.
    expect(await response.json()).toMatchObject({ country: "US", displayedSold: 7 });
  });

  it("runs the automatic increments on the visitor's own zone (?tz=)", async () => {
    vi.mocked(prisma.experience.findUnique).mockResolvedValue({
      maxSpots: 10,
      tripRequests: [{ originCountry: "US" }],
    } as never);
    // 00:00 UTC is 16:00 Sunday in Los Angeles: their window hasn't opened.
    const la = await GET(request("country=US&tz=America%2FLos_Angeles"), context);
    expect(await la.json()).toMatchObject({ country: "US", displayedSold: 1 });
    // A zone outside the country is ignored (New York clock: 1 + 6).
    const paris = await GET(request("country=US&tz=Europe%2FParis"), context);
    expect(await paris.json()).toMatchObject({ country: "US", displayedSold: 7 });
  });

  it("accepts lowercase ISO and keeps default capacity", async () => {
    vi.mocked(prisma.experience.findUnique).mockResolvedValue({
      maxSpots: null,
      tripRequests: [],
    } as never);
    expect(await (await GET(request("country=mx"), context)).json()).toEqual({
      country: "MX",
      displayedSold: 0,
      isSoldOut: false,
      totalSlots: 10,
    });
  });

  it("caps the sum of country real and automatic counts", async () => {
    vi.setSystemTime(new Date("2026-09-28T03:00:00Z"));
    expect(await (await GET(request(), context)).json()).toMatchObject({
      displayedSold: 10,
      isSoldOut: true,
    });
  });

  it("returns 404 for a missing drop", async () => {
    vi.mocked(prisma.experience.findUnique).mockResolvedValue(null);
    expect((await GET(request(), context)).status).toBe(404);
  });
});
