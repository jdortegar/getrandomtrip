import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ review: { groupBy: vi.fn() } }));
const published = vi.hoisted(() => vi.fn());
const stories = vi.hoisted(() => ({ getEditorialStories: vi.fn(), getTripperStories: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/tripper-profile/reviews.server", () => ({ getPublishedProfile: published }));
vi.mock("@/lib/tripper-profile/stories.server", () => stories);

import type { TripperProfile } from "@/types/tripper";
import { getProfileRatings, getPublicProfile } from "../public-page.server";
import { completeContent } from "./fixture";

const tripper = {
  avatarUrl: "/api/upload/owner_1/avatar/me.webp",
  availableTypes: ["Couple"],
  bio: "Vivo en Lima.",
  destinations: ["Perú"],
  heroImage: "https://old.example.com/api/upload/owner_1/hero/cover.webp",
  id: "owner_1",
  location: "Lima, Perú",
  name: "Ana Ruiz",
  tripperSlug: "ana-ruiz",
} as unknown as TripperProfile;

const story = (id: string) => ({ category: "", href: `/blog/${id}`, id, imageUrl: "/x.jpg", title: id });

beforeEach(() => {
  vi.resetAllMocks();
  published.mockResolvedValue(null);
  stories.getTripperStories.mockResolvedValue([story("a"), story("b"), story("c"), story("d")]);
  stories.getEditorialStories.mockResolvedValue([story("e")]);
  db.review.groupBy.mockResolvedValue([]);
});

describe("getPublicProfile", () => {
  it("shows the published profile, never the account's data", async () => {
    published.mockResolvedValue(completeContent());
    const { view } = await getPublicProfile(tripper, "es");
    expect(view.identity.name).toBe("Ana");
    expect(view.identity.city).toBe("Mendoza");
    expect(view.travelTypes.map(({ type }) => type)).toEqual(["paws"]);
    expect(view.featuredStoryIds).toEqual([]);
  });

  it("without a published profile, uses the account: name, bio, photo, cover, places and latest stories", async () => {
    const { view } = await getPublicProfile(tripper, "en");
    expect(view.identity).toMatchObject({ archetype: "", city: "Lima", countryCode: "PE", headline: "", name: "Ana Ruiz" });
    expect(view.identity.portrait.url).toBe(tripper.avatarUrl);
    expect(view.identity.cover.url).toBe("/api/upload/owner_1/hero/cover.webp");
    expect(view.bio.body).toBe("Vivo en Lima.");
    expect(view.places.map(({ countryCode }) => countryCode)).toEqual(["PE"]);
    expect(view.featuredStoryIds).toEqual(["a", "b", "c"]);
    expect(view.travelTypes.length).toBeGreaterThanOrEqual(3);
  });

  it("shows a Randomtrip photo, not described as the Tripper's, for an account without a cover", async () => {
    const { identity } = (await getPublicProfile({ ...tripper, avatarUrl: null, heroImage: null }, "es")).view;
    expect(identity.cover.url).toBe("/images/brand-book/van-overlook.jpg");
    expect(identity.coverAlt).toBe("");
    expect(identity.portrait.url).toBe("");
  });

  it("sends every card to that Tripper's landing, in the language of the page", async () => {
    const { journeyHrefs } = await getPublicProfile(tripper, "en");
    expect(journeyHrefs.couple).toBe("/en/experiences/by-type/couple?tripper=ana-ruiz");
    expect(journeyHrefs.paws).toBe("/en/experiences/by-type/paws?tripper=ana-ruiz");
  });

  it("says which types the Tripper has an active experience for", async () => {
    expect((await getPublicProfile(tripper, "es")).offeredTypes).toEqual(["couple"]);
  });
});

describe("getProfileRatings", () => {
  it("averages approved, public reviews per type", async () => {
    db.review.groupBy.mockResolvedValue([
      { _avg: { rating: 4.6667 }, tripType: "couple" },
      { _avg: { rating: 5 }, tripType: null },
    ]);
    expect(await getProfileRatings("owner_1")).toEqual({ couple: "4.7" });
    expect(db.review.groupBy.mock.calls[0]![0].where).toEqual({ isApproved: true, isPublic: true, tripperId: "owner_1" });
  });

  it("shows no ratings if they cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.review.groupBy.mockRejectedValue(new Error("down"));
    expect(await getProfileRatings("owner_1")).toEqual({});
  });
});
