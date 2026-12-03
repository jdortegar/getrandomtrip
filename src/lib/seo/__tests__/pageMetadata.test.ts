import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { PageMetaKey } from "@/lib/types/dictionary";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import { pageMetadata, staticPageMetadata } from "@/lib/seo/pageMetadata";

const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("pageMetadata", () => {
  it("always ships a share image, a noindex robots tag and an absolute title", () => {
    const m = pageMetadata({ title: "T | Randomtrip", description: "D" });
    expect(m.title).toEqual({ absolute: "T | Randomtrip", template: "%s - Randomtrip" });
    expect(m.description).toBe("D");
    expect(m.openGraph).toMatchObject({ images: [DEFAULT_OG_IMAGE], siteName: "Randomtrip" });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", images: [DEFAULT_OG_IMAGE.url] });
    expect(m.robots).toEqual({ follow: false, index: false });
  });

  it("leaves OG/Twitter text to Next.js autofill so child segments don't inherit it", () => {
    const m = pageMetadata({ title: "T", description: "D" });
    expect(m.openGraph).not.toHaveProperty("title");
    expect(m.openGraph).not.toHaveProperty("description");
    expect(m.twitter).not.toHaveProperty("title");
  });
});

describe("staticPageMetadata", () => {
  it("localizes every pageMeta entry with a non-empty title and description", async () => {
    for (const key of Object.keys(es.pageMeta) as PageMetaKey[]) {
      const esMeta = await staticPageMetadata(key)(params("es"));
      const enMeta = await staticPageMetadata(key)(params("en"));
      expect(esMeta.title).toMatchObject({ absolute: es.pageMeta[key].title });
      expect(enMeta.title).toMatchObject({ absolute: en.pageMeta[key].title });
      expect(es.pageMeta[key].description.length).toBeGreaterThan(10);
      expect(en.pageMeta[key].description.length).toBeGreaterThan(10);
    }
  });

  it("has the same keys in both locales", () => {
    expect(Object.keys(en.pageMeta).sort()).toEqual(Object.keys(es.pageMeta).sort());
  });

  it("falls back to Spanish for an unknown locale", async () => {
    const m = await staticPageMetadata("login")(params("xx"));
    expect(m.title).toMatchObject({ absolute: es.pageMeta.login.title });
  });
});
