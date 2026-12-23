import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileAtlasList } from "@/components/app/tripper-profile/TripperProfileAtlasList";
import { TripperProfileClosing } from "@/components/app/tripper-profile/TripperProfileClosing";
import { TripperProfileStories } from "@/components/app/tripper-profile/TripperProfileStories";
import es from "@/dictionaries/es.json";
import type { TripperProfilePlace, TripperProfileStoryOption } from "@/types/tripper";

const copy = es.tripperPublicProfile;
const PLACES: TripperProfilePlace[] = [
  { city: "Mendoza", countryCode: "AR", id: "1", isLocalExpert: true, storyId: "s1" },
  { city: "Lisboa", countryCode: "PT", id: "2", isLocalExpert: false },
];
const STORIES = [
  { category: "Notas", href: "/blog/uno", id: "s1", imageUrl: "/a.jpg", minutes: 3, title: "Uno" },
  { category: "Notas", href: "/blog/dos", id: "s2", imageUrl: "/b.jpg", title: "Dos" },
] as TripperProfileStoryOption[];

function parse(node: React.ReactElement) {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(node);
  return root;
}

describe("lower public profile sections", () => {
  it("links each story card with its byline and a call to read it", () => {
    const root = parse(<TripperProfileStories copy={copy.stories} carouselCopy={copy.carousel} firstName="Nico" name="Nico Aranda" source="tripper" stories={STORIES} />);
    const cards = [...root.querySelectorAll("a")];

    expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/blog/uno", "/blog/dos"]);
    expect(cards[0].textContent).toContain("Notas · 3 min");
    expect(cards[0].textContent).toContain("Por Nico Aranda");
    expect(cards[0].textContent).toContain("Leer historia");
    expect(root.querySelector("a svg")).toBeNull();
  });

  it("shows every place without the up-close filter or label", () => {
    const props = { copy: copy.atlas, locale: "es", places: PLACES, storyHrefs: { s1: "/blog/uno" } };
    const atlas = parse(<TripperProfileAtlas {...props} firstName="Nico" />);
    const list = parse(<TripperProfileAtlasList {...props} />);

    expect(atlas.textContent).toContain("2 países · 2 lugares");
    expect(atlas.textContent).not.toContain("Conozco de cerca");
    expect(list.textContent).not.toContain("Conozco de cerca");
    for (const root of [atlas, list]) expect(root.querySelector("a[href='/blog/uno']")?.textContent).toBe("Leer la historia");
  });

  it("closes with a button without an arrow", () => {
    expect(parse(<TripperProfileClosing copy={copy.closing} firstName="Nico" />).querySelector("a svg")).toBeNull();
  });
});
