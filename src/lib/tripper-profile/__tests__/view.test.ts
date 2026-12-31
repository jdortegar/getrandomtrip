import { describe, expect, it } from "vitest";
import { getPublicTravelerTypeSlugs } from "@/lib/data/traveler-types";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { toProfileView } from "@/lib/tripper-profile/view";
import { completeContent } from "./fixture";

const labels = (dict: typeof es) => ({
  affinities: dict.tripperProfileEditor.perspective.affinityOptions,
  archetypes: dict.tripperProfileReview.archetypes,
  coverAlt: dict.tripperPublicProfile.hero.coverAlt,
});

describe("toProfileView", () => {
  it("shows the profile in one language, with the original where there is no translation", () => {
    const content = completeContent();
    content.bio.title.en = "By another street";
    const view = toProfileView(content, "en", labels(en));
    expect(view.bio.title).toBe("By another street");
    expect(view.identity.headline).toBe("Creo en los caminos secundarios.");
    expect(view.bio.affinities).toEqual(["Local tables", "Mirada propia"]);
    expect(view.identity.archetype).toBe(en.tripperProfileReview.archetypes.flavorExplorer);
  });

  it("generates the cover description", () => {
    const view = toProfileView(completeContent(), "es", labels(es));
    expect(view.identity.coverAlt).toContain("Ana");
    expect(view.identity.coverAlt).not.toContain("{{");
  });

  it("keeps the framing and shows only the selected travel types, with Randomtrip's photo by default", () => {
    const content = completeContent();
    content.travelTypes = [
      { imageUrl: "/mine.webp", isSelected: false, type: "solo" },
      { imageUrl: "", isSelected: true, type: "paws" },
    ];
    const view = toProfileView(content, "es", labels(es));
    expect(view.identity.cover).toEqual({ url: content.cover.url, x: 55, y: 50 });
    expect(view.travelTypes).toEqual([
      { imageUrl: "/images/journey-types/paws-card.jpg", type: "paws" },
    ]);
  });

  it("offers every available type when none is selected, so there is always a way to book", () => {
    const content = completeContent();
    content.travelTypes = [{ imageUrl: "/mine.webp", isSelected: false, type: "solo" }];
    const { travelTypes } = toProfileView(content, "es", labels(es));
    expect(travelTypes.map(({ type }) => type)).toEqual(getPublicTravelerTypeSlugs());
    expect(travelTypes.every(({ imageUrl }) => imageUrl.length > 0)).toBe(true);
  });

  it("does not repeat the country when the city already carries it", () => {
    const cityOf = (city: string, countryCode: string) => {
      const content = { ...completeContent(), city, countryCode };
      return toProfileView(content, "es", labels(es)).identity.city;
    };
    expect(cityOf("Buenos Aires, Argentina", "AR")).toBe("Buenos Aires");
    expect(cityOf("Lima, Peru", "PE")).toBe("Lima");
    expect(cityOf("La Plata, Buenos Aires, Argentina", "AR")).toBe("La Plata, Buenos Aires");
    expect(cityOf("Atlanta, Georgia", "US")).toBe("Atlanta, Georgia");
    expect(cityOf("Mendoza", "AR")).toBe("Mendoza");
    expect(cityOf("Panamá", "PA")).toBe("Panamá");
  });
});
