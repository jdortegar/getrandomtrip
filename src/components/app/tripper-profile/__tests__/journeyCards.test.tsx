import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripperProfileViewFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperProfileJourneyCards } from "@/components/app/tripper-profile/TripperProfileJourneyCards";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const HREFS = { couple: "/c", family: "/f", group: "/g", honeymoon: "/h", paws: "/p", solo: "/s" };

function render(locale: "en" | "es", ratings?: { solo: string }, count?: number) {
  const dict = locale === "en" ? en : es;
  const view = tripperProfileViewFixture(locale);
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <TripperProfileJourneyCards
      cards={view.travelTypes.slice(0, count)}
      copy={dict.tripperPublicProfile.journeys}
      hrefs={HREFS}
      name="Nico Aranda"
      portrait={view.identity.portrait}
      ratings={ratings}
      casualName="Nico"
      typeCopy={dict.tripperProfileEditor.travelerTypes.types}
    />,
  );
  return root;
}

describe("TripperProfileJourneyCards", () => {
  it("names the Tripper in the heading", () => {
    expect(render("es").querySelector("header")?.textContent).toContain("TU PRÓXIMO VIAJE by Nico Aranda");
    expect(render("es").querySelector("h2")?.textContent).toBe("Planifica tu Randomtrip con Nico.");
    expect(render("en").querySelector("h2")?.textContent).toBe("Plan your Randomtrip with Nico.");
  });

  it("shows product, author, type, description and action on each card, linked to its journey", () => {
    const card = render("es").querySelector('a[href="/s"]');

    expect([...(card?.querySelectorAll("[data-part]") ?? [])].map((part) => part.textContent)).toEqual([
      "SOLUM",
      "By TripperNico Aranda",
      "Solo",
      "Un viaje único",
      "Empieza tu viaje",
    ]);
  });

  it("puts more than three travel types in a carousel and keeps up to three in a grid", () => {
    for (const count of [1, 3]) {
      const grid = render("es", undefined, count);
      expect(grid.querySelector("[data-component=EmblaCarousel]")).toBeNull();
      expect(grid.querySelectorAll("ul > li > a")).toHaveLength(count);
    }

    const carousel = render("es", undefined, 4).querySelector("[data-component=EmblaCarousel]");
    expect(carousel?.querySelectorAll("[data-component=TripperProfileJourneyCard]")).toHaveLength(4);
  });

  it("shows a rating only for the types that have one", () => {
    expect(render("es").querySelectorAll("[data-component=ReviewBadge]")).toHaveLength(0);

    const rated = render("es", { solo: "4.9" });
    expect(rated.querySelectorAll("[data-component=ReviewBadge]")).toHaveLength(1);
    expect(rated.querySelector('a[href="/s"] [data-component=ReviewBadge]')?.textContent).toBe("4.9");
  });

  it("announces the types the site has not launched, without a link, as the home does", () => {
    for (const [locale, label] of [["es", "Próximamente"], ["en", "Coming soon"]] as const) {
      const root = render(locale);
      for (const href of [HREFS.family, HREFS.honeymoon, HREFS.paws]) {
        expect(root.querySelector(`a[href="${href}"]`)).toBeNull();
      }
      const cards = [...root.querySelectorAll("[data-component=TripperProfileJourneyCard]")];
      const unlaunched = cards.filter((card) => card.tagName !== "A");
      expect(unlaunched).toHaveLength(cards.length - root.querySelectorAll("a[data-component=TripperProfileJourneyCard]").length);
      expect(unlaunched.length).toBeGreaterThan(0);
      for (const card of unlaunched) expect(card.querySelector("[data-part=cta]")?.textContent).toBe(label);
      expect(root.querySelector('a[href="/s"] [data-part=cta]')?.textContent).not.toBe(label);
    }
  });
});
