import { describe, expect, it } from "vitest";
import {
  buildEmptyProfileContent,
  findMissingProfileFields,
  getLocalizedText,
  seedProfileContent,
} from "../content";
import { parseProfileContent } from "../validation";
import type { TripperProfileContent } from "@/types/tripperProfile";
import { OWNER_ID, completeContent, image, video } from "./fixture";

const parse = (content: unknown) => parseProfileContent(content, OWNER_ID);
const issuesOf = (change: (content: TripperProfileContent) => void) => {
  const content = completeContent();
  change(content);
  const result = parse(content);
  return result.ok ? [] : result.issues;
};
const text = (length: number) => "a".repeat(length);

describe("parseProfileContent", () => {
  it("accepts an empty draft and a complete one, unchanged", () => {
    const empty = buildEmptyProfileContent("en");
    expect(parse(empty)).toEqual({ content: empty, ok: true });
    expect(parse(completeContent())).toEqual({ content: completeContent(), ok: true });
  });

  it("keeps the short name as typed", () => {
    const content = { ...completeContent(), shortName: "TramandoViajes" };
    expect(parse(content)).toEqual({ content, ok: true });
  });

  it("drops fields that are not part of the profile, such as the public URL", () => {
    const result = parse({ ...completeContent(), isAdmin: true, slug: "other" });
    expect(result).toEqual({ content: completeContent(), ok: true });
  });

  it.each([null, "x", {}, []])("rejects a body that is not a profile: %j", (body) => {
    expect(parse(body).ok).toBe(false);
  });

  it.each<[string, number, (c: TripperProfileContent, value: string) => void]>([
    ["name", 40, (c, v) => (c.name = v)],
    ["shortName", 30, (c, v) => (c.shortName = v)],
    ["city", 60, (c, v) => (c.city = v)],
    ["headline.es", 170, (c, v) => (c.headline.es = v)],
    ["headline.en", 170, (c, v) => (c.headline.en = v)],
    ["bio.title.es", 60, (c, v) => (c.bio.title.es = v)],
    ["bio.lead.es", 180, (c, v) => (c.bio.lead.es = v)],
    ["bio.body.en", 900, (c, v) => (c.bio.body.en = v)],
    ["bio.more.es", 600, (c, v) => (c.bio.more.es = v)],
    ["affinities.0.label.es", 40, (c, v) => (c.affinities = [{ kind: "custom", label: { en: "", es: v } }])],
    ["gallery.0.caption.es", 120, (c, v) => (c.gallery = [{ caption: { en: "", es: v }, id: "g", kind: "photo", url: image("g") }])],
  ])("limits %s to %i characters", (path, max, set) => {
    expect(issuesOf((c) => set(c, text(max)))).toEqual([]);
    expect(issuesOf((c) => set(c, text(max + 1)))).toEqual([{ code: "too_long", path }]);
  });

  it("limits affinities to three and refuses repeated ones", () => {
    const listed = (key: "cityLife" | "seaCoast" | "backRoads" | "slowTravel") => ({ key, kind: "listed" as const });
    expect(issuesOf((c) => (c.affinities = [listed("cityLife"), listed("seaCoast"), listed("backRoads"), listed("slowTravel")]))).toEqual([
      { code: "too_many", path: "affinities" },
    ]);
    expect(issuesOf((c) => (c.affinities = [listed("cityLife"), listed("cityLife")]))).toEqual([{ code: "invalid", path: "affinities" }]);
  });

  it("limits the gallery to eight and featured stories to three", () => {
    const item = (i: number) => ({ caption: { en: "", es: "" }, id: `g${i}`, kind: "photo" as const, url: image(`g${i}`) });
    expect(issuesOf((c) => (c.gallery = Array.from({ length: 9 }, (_, i) => item(i))))).toEqual([{ code: "too_many", path: "gallery" }]);
    expect(issuesOf((c) => (c.featuredStoryIds = ["post_a", "post_b", "post_c", "post_d"]))).toEqual([{ code: "too_many", path: "featuredStoryIds" }]);
  });

  it("accepts the six travel types once each", () => {
    const types = ["solo", "couple", "group", "family", "honeymoon", "paws"] as const;
    const cards = types.map((type) => ({ imageUrl: image(type), isSelected: true, type }));
    expect(issuesOf((c) => (c.travelTypes = cards))).toEqual([]);
    expect(issuesOf((c) => (c.travelTypes = [cards[0], cards[0]]))).toEqual([{ code: "invalid", path: "travelTypes" }]);
  });

  it("refuses an archetype or country outside the lists", () => {
    expect(issuesOf((c) => (c.archetype = "guru" as never))).toEqual([{ code: "invalid", path: "archetype" }]);
    expect(issuesOf((c) => (c.countryCode = "ZZ"))).toEqual([{ code: "invalid", path: "countryCode" }]);
  });

  it.each([
    "https://evil.example/x.webp",
    "https://lh3.googleusercontent.com/a/photo",
    "/api/upload/other_user/tripper-profile/x.webp",
    `/api/upload/${OWNER_ID}/avatar/x.svg`,
    `/api/upload/${OWNER_ID}/tripper-profile/../../x.webp`,
    video("clip"),
    "blob:http://localhost/1",
  ])("refuses an image the server did not check: %s", (url) => {
    expect(issuesOf((c) => (c.portrait.url = url))).toEqual([{ code: "invalid", path: "portrait.url" }]);
  });

  it("checks each media link against its provider", () => {
    const item = (provider: "youtube" | "upload", url: string) => ({
      id: "m", isVisible: true, posterUrl: "", provider, title: { en: "", es: "Video" }, url,
    });
    expect(issuesOf((c) => (c.mediaItems = [item("youtube", "https://youtu.be/LXb3EKWsInQ"), { ...item("upload", video("clip")), id: "n" }]))).toEqual([]);
    expect(issuesOf((c) => (c.mediaItems = [item("youtube", "https://evil.example/watch")]))).toEqual([{ code: "invalid", path: "mediaItems.0.url" }]);
    expect(issuesOf((c) => (c.mediaItems = [item("upload", image("photo"))]))).toEqual([{ code: "invalid", path: "mediaItems.0.url" }]);
  });

  it("accepts only https links, and LinkedIn only on its own domain", () => {
    expect(issuesOf((c) => (c.websiteUrl = "javascript:alert(1)"))).toEqual([{ code: "invalid", path: "websiteUrl" }]);
    expect(issuesOf((c) => (c.linkedinUrl = "https://linkedin.com.evil.example/in/ana"))).toEqual([{ code: "invalid", path: "linkedinUrl" }]);
    expect(issuesOf((c) => { c.linkedinUrl = "https://www.linkedin.com/in/ana"; c.websiteUrl = "https://ana.example"; })).toEqual([]);
  });
});

describe("findMissingProfileFields", () => {
  it("finds nothing in a complete profile without a translation", () => {
    expect(findMissingProfileFields(completeContent())).toEqual([]);
  });

  it("names every required field of an empty profile", () => {
    expect(findMissingProfileFields(buildEmptyProfileContent("en")).map((issue) => issue.path)).toEqual([
      "name", "countryCode", "city", "headline.en", "portrait.url", "cover.url", "archetype",
      "travelTypes", "bio.title.en", "bio.body.en", "affinities",
    ]);
  });

  it("does not accept the translation alone", () => {
    const content = completeContent();
    content.bio.title = { en: "Only English", es: "  " };
    expect(findMissingProfileFields(content)).toEqual([{ code: "required", path: "bio.title.es" }]);
  });

  it("asks for the minimum lengths", () => {
    const content = completeContent();
    content.name = "A";
    content.headline.es = text(14);
    content.bio.body.es = text(79);
    expect(findMissingProfileFields(content)).toEqual([
      { code: "too_short", path: "name" },
      { code: "too_short", path: "headline.es" },
      { code: "too_short", path: "bio.body.es" },
    ]);
  });

  it("asks for a title and a link only on visible media", () => {
    const content = completeContent();
    const item = { id: "m", isVisible: true, posterUrl: "", provider: "youtube" as const, title: { en: "", es: "" }, url: "" };
    content.mediaItems = [item, { ...item, id: "n", isVisible: false }];
    expect(findMissingProfileFields(content).map((issue) => issue.path)).toEqual(["mediaItems.0.title.es", "mediaItems.0.url"]);
  });
});

describe("getLocalizedText", () => {
  it("shows the original when the translation is missing", () => {
    expect(getLocalizedText({ en: "Hi", es: "Hola" }, "en", "es")).toBe("Hi");
    expect(getLocalizedText({ en: " ", es: "Hola" }, "en", "es")).toBe("Hola");
  });
});

describe("seedProfileContent", () => {
  const user = {
    availableTypes: ["couple", "paws", "unknown"], bio: "My bio", destinations: ["Argentina", "argentina", "Nowhere"],
    locale: "en", location: "Mendoza", name: "Ana Legal", nickname: "Ana",
  };

  it("starts from what the account already has, in its own language", () => {
    const content = seedProfileContent(user);
    expect(content).toMatchObject({
      bio: { body: { en: "My bio", es: "" } }, city: "Mendoza", cover: { url: "", x: 50, y: 50 },
      linkedinUrl: "", name: "Ana", portrait: { url: "" }, sourceLocale: "en",
    });
    expect(content.places.map((place) => place.countryCode)).toEqual(["AR"]);
    expect(content.travelTypes.filter((card) => card.isSelected).map((card) => card.type)).toEqual(["couple", "paws"]);
  });

  it("splits a location that ends in its country", () => {
    const seed = (location: string) => {
      const { city, countryCode } = seedProfileContent({ ...user, location });
      return [city, countryCode];
    };
    expect(seed("Buenos Aires, Argentina")).toEqual(["Buenos Aires", "AR"]);
    expect(seed("Mendoza")).toEqual(["Mendoza", ""]);
    expect(seed("San Francisco, CA")).toEqual(["San Francisco, CA", ""]);
    expect(seed("Argentina")).toEqual(["Argentina", ""]);
  });

  it("works for an account with nothing filled in", () => {
    const content = seedProfileContent({
      availableTypes: [], bio: null, destinations: [], locale: null, location: null, name: "Ana", nickname: null,
    });
    expect(content.sourceLocale).toBe("es");
    expect(parse(content).ok).toBe(true);
  });
});
