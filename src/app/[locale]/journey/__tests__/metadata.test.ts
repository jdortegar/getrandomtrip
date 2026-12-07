import { describe, expect, it, vi } from "vitest";

// Importing the page module must not touch auth, Prisma, or attribution.
vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/tripper/attribution-server", () => ({
  readAttributionSlug: vi.fn(),
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  getTripperJourneyContext: vi.fn(),
}));

import { generateMetadata } from "@/app/[locale]/journey/page";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";

function meta(locale: string, travelType?: string | string[]) {
  return generateMetadata({
    params: Promise.resolve({ locale }),
    searchParams: Promise.resolve(travelType ? { travelType } : {}),
  });
}

describe("journey generateMetadata (share previews)", () => {
  it("emits Open Graph and Twitter tags with the default image when no travel type is given", async () => {
    const m = await meta("es");
    expect(m.title).toBe("Planifica tu viaje | Randomtrip");
    expect(m.openGraph).toMatchObject({
      title: m.title,
      description: m.description,
      images: [DEFAULT_OG_IMAGE],
      url: expect.stringMatching(/\/journey$/),
    });
    expect(m.twitter).toMatchObject({
      card: "summary_large_image",
      title: m.title,
      images: [DEFAULT_OG_IMAGE.url],
    });
    expect(m.robots).toEqual({ follow: false, index: false });
  });

  it("tailors title, description and og:url to a known travelType", async () => {
    const m = await meta("en", "couple");
    expect(m.title).toBe("Couple · Plan your trip | Randomtrip");
    expect(m.description).toMatch(/secret destinations together/);
    expect(m.openGraph).toMatchObject({
      url: expect.stringMatching(/\/en\/journey\?travelType=couple$/),
    });
  });

  it("resolves aliases and repeated query keys to the canonical slug", async () => {
    const m = await meta("es", ["pareja", "solo"]);
    expect(m.title).toBe("En Pareja · Planifica tu viaje | Randomtrip");
    expect(m.openGraph).toMatchObject({
      url: expect.stringMatching(/\/journey\?travelType=couple$/),
    });
  });

  it("falls back to generic copy for an unknown travelType and an invalid locale", async () => {
    const m = await meta("xx", "<script>");
    expect(m.title).toBe("Planifica tu viaje | Randomtrip");
    expect(m.openGraph).toMatchObject({
      url: expect.stringMatching(/\/journey$/),
    });
  });
});
