import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripperProfileViewFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileHero } from "@/components/app/tripper-profile/TripperProfileHero";
import { TripperProfileMediaCard } from "@/components/app/tripper-profile/TripperProfileMediaCard";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { TripperProfileMediaItem } from "@/types/tripper";

const DICTS = { en: en.tripperPublicProfile, es: es.tripperPublicProfile };
type Lang = keyof typeof DICTS;

function parse(node: React.ReactElement) {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(node);
  return root;
}

describe("map counts", () => {
  const atlas = (lang: Lang, cities: string[]) =>
    parse(
      <TripperProfileAtlas
        copy={DICTS[lang].atlas}
        casualName="Ana"
        locale={lang}
        places={cities.map((city, index) => ({ city, countryCode: index === 2 ? "AR" : "MX", id: String(index), isLocalExpert: false }))}
        stories={[]}
      />,
    ).querySelector("p.uppercase.text-ink")!.textContent;

  it.each([
    ["es", "1 país · 1 lugar", "1 país · 2 lugares", "2 países · 3 lugares"],
    ["en", "1 country · 1 place", "1 country · 2 places", "2 countries · 3 places"],
  ] as const)("uses the singular for one country or place (%s)", (lang, one, mixed, many) => {
    expect(atlas(lang, ["Oaxaca"])).toBe(one);
    expect(atlas(lang, ["Oaxaca", "Puebla"])).toBe(mixed);
    expect(atlas(lang, ["Oaxaca", "Puebla", "Mendoza"])).toBe(many);
  });
});

describe("name in the hero", () => {
  const nameFit = (name: string) => {
    const view = tripperProfileViewFixture("es");
    const root = parse(<TripperProfileHero copy={DICTS.es.hero} identity={{ ...view.identity, name }} locale="es" />);
    return root.querySelector("h1")!;
  };

  it("sizes the letters by the longest word, so it fits its column", () => {
    const heading = nameFit("La Transandina");
    expect(heading.getAttribute("style")).toContain("--name-letters:12");
    expect(heading.textContent).toBe("LaTransandina.");
    // `cn` drops a line height written before the font size.
    expect(heading.className).toContain(" leading-[0.88]");
  });

  it("counts a single word without the closing dot", () => {
    expect(nameFit("CaminosAbiertos").getAttribute("style")).toContain("--name-letters:15");
  });
});

describe("social content without a cover", () => {
  const item: TripperProfileMediaItem = { id: "1", isVisible: true, posterUrl: "", provider: "instagram", title: "Las calles", url: "https://www.instagram.com/reel/abc/" };
  const box = (patch: Partial<TripperProfileMediaItem>) =>
    parse(<TripperProfileMediaCard copy={DICTS.es.media} index={1} item={{ ...item, ...patch }} />).querySelector("[data-slot=poster]")!;

  it("shows a light card with the channel instead of a dark box", () => {
    expect(box({}).className).not.toContain("bg-ink");
    expect(box({}).querySelector("[data-slot=poster-fallback]")?.textContent).toBe("Instagram");
  });

  it("keeps the cover or the first video frame when there is one", () => {
    expect(box({ posterUrl: "/cover.webp" }).querySelector("[data-slot=poster-fallback]")).toBeNull();
    expect(box({ provider: "upload", url: "/clip.mp4" }).querySelector("video")).not.toBeNull();
    expect(box({ provider: "upload", url: "/clip.mp4" }).querySelector("[data-slot=poster-fallback]")).toBeNull();
  });
});

describe("questions and answers", () => {
  const answers = (lang: Lang) => DICTS[lang].faq.items.map((entry) => entry.answer);

  it("doesn't suggest that the Tripper may join the trip", () => {
    expect(answers("es")[0]).not.toMatch(/presencia/i);
    expect(answers("en")[0]).not.toMatch(/joins/i);
  });

  it("places transport details at the reveal, 48 hours before leaving", () => {
    expect(answers("es")[2]).toContain("48 horas antes de salir");
    expect(answers("en")[2]).toContain("48 hours before departure");
  });
});
