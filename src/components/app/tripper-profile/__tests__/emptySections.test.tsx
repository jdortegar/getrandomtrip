import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  tripperProfileStoriesFixture,
  tripperProfileViewFixture,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { TripperProfileView } from "@/types/tripperProfile";

const HREFS = { couple: "/c", family: "/f", group: "/g", honeymoon: "/h", paws: "/p", solo: "/s" };
const DICTS = { en, es };

function render(locale: "en" | "es", view: TripperProfileView, extra: Partial<Parameters<typeof TripperPublicProfile>[0]> = {}) {
  const dict = DICTS[locale];
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <TripperPublicProfile
      copy={dict.tripperPublicProfile}
      editorialStories={[]}
      journeyHrefs={HREFS}
      locale={locale}
      stories={[]}
      typeCopy={dict.tripperProfileEditor.travelerTypes.types}
      view={view}
      {...extra}
    />,
  );
  return root;
}

const links = (root: HTMLElement, anchor: string) => root.querySelectorAll(`a[href="#${anchor}"]`).length;

describe("sections without content", () => {
  it.each(["es", "en"] as const)("hides them and every link to them (%s)", (locale) => {
    const view = tripperProfileViewFixture(locale);
    const root = render(locale, {
      ...view,
      bio: { affinities: [], body: "", lead: "", more: "", title: "" },
      identity: { ...view.identity, headline: "" },
      mediaItems: [],
      places: [],
    });
    for (const anchor of ["about", "atlas", "stories"]) {
      expect(root.querySelector(`#${anchor}`)).toBeNull();
      expect(links(root, anchor)).toBe(0);
    }
    expect(root.querySelector("#tripper-media-title")).toBeNull();
    expect(root.querySelector("#journeys")).not.toBeNull();
    expect([...root.querySelectorAll("p, h1, h2")].filter((node) => !node.textContent?.trim())).toEqual([]);
  });

  it("keeps every link to a section that is there", () => {
    const root = render("es", tripperProfileViewFixture("es"), { stories: tripperProfileStoriesFixture("es") });
    for (const anchor of ["about", "atlas", "stories"]) {
      expect(root.querySelector(`#${anchor}`)).not.toBeNull();
      expect(links(root, anchor)).toBeGreaterThan(0);
    }
  });

  it("leads every link to a section of the page", () => {
    const root = render("es", tripperProfileViewFixture("es"), { stories: tripperProfileStoriesFixture("es") });
    const targets = [...root.querySelectorAll('a[href^="#"]')]
      .map((link) => link.getAttribute("href") ?? "")
      // The sample stories link to "#".
      .filter((href) => href !== "#");
    expect(new Set(targets)).toEqual(new Set(["#about", "#atlas", "#journeys", "#stories"]));
    for (const target of targets) expect(root.querySelectorAll(target)).toHaveLength(1);
  });

  it("a bio without its own title is headed with the name", () => {
    const view = tripperProfileViewFixture("es");
    const root = render("es", { ...view, bio: { affinities: [], body: "Vivo en Lima.", lead: "", more: "", title: "" } });
    expect(root.querySelector("#tripper-about-title")?.textContent).toBe(`Acerca de ${view.identity.name}`);
    expect(root.querySelector("#about")?.textContent).toBe(`Acerca de ${view.identity.name}Vivo en Lima.`);
  });
});

describe("cards of types the Tripper has no experience for", () => {
  it("are signed by Randomtrip, without the Tripper's portrait, and still lead to the same landing", () => {
    const root = render("es", tripperProfileViewFixture("es"), { offeredTypes: ["solo"] });
    const author = (href: string) => root.querySelector(`a[href="${href}"] [data-part=author]`);
    expect(author("/s")?.textContent).toBe("By TripperNico Aranda");
    expect(author("/c")?.textContent).toBe("ByRandomtrip");
    expect(author("/c")?.querySelectorAll("img")).toHaveLength(0);
  });

  it("shows the ratings it is given", () => {
    const root = render("es", tripperProfileViewFixture("es"), { ratings: { solo: "4.9" } });
    expect(root.querySelectorAll("[data-component=ReviewBadge]")).toHaveLength(1);
  });
});
