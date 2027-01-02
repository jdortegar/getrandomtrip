import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileClosing } from "@/components/app/tripper-profile/TripperProfileClosing";
import { TripperProfileStories } from "@/components/app/tripper-profile/TripperProfileStories";
import es from "@/dictionaries/es.json";
import type { TripperProfilePlace, TripperProfileStoryOption } from "@/types/tripper";

const copy = es.tripperPublicProfile;
const PLACES: TripperProfilePlace[] = [
  { city: "Mendoza", countryCode: "AR", id: "1", isLocalExpert: true },
  { city: "Lisboa", countryCode: "PT", id: "2", isLocalExpert: false },
];
const STORIES = [
  { category: "Notas", destinations: [{ city: "Mendoza", countryCode: "AR" }], href: "/blog/uno", id: "s1", imageUrl: "/a.jpg", minutes: 3, title: "Uno" },
  { category: "Notas", destinations: [{ city: "mendoza", countryCode: "AR" }, { city: "Lisboa", countryCode: "PT" }], href: "/blog/dos", id: "s2", imageUrl: "/b.jpg", title: "Dos" },
] as TripperProfileStoryOption[];

function parse(node: React.ReactElement) {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(node);
  return root;
}

describe("lower public profile sections", () => {
  it("links each story card with its byline and a call to read it", () => {
    const root = parse(<TripperProfileStories copy={copy.stories} casualName="Nico" name="Nico Aranda" source="tripper" stories={STORIES} />);
    const cards = [...root.querySelectorAll("a")];

    expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/blog/uno", "/blog/dos"]);
    expect(cards[0].textContent).toContain("Notas · 3 min");
    expect(cards[0].textContent).toContain("Por Nico Aranda");
    expect(cards[0].textContent).toContain("Leer historia");
    expect(root.querySelector("a svg")).toBeNull();
  });

  it("shows each place with its articles", () => {
    const atlas = parse(<TripperProfileAtlas copy={copy.atlas} casualName="Nico" locale="es" places={PLACES} stories={STORIES} />);

    expect(atlas.textContent).toContain("2 países · 2 lugares");
    expect(atlas.textContent).not.toContain("Conozco de cerca");
    expect(atlas.textContent).toContain("Ver artículos (2)");
    expect([...atlas.querySelectorAll("a")].map((link) => [link.getAttribute("href"), link.textContent])).toEqual([
      ["/blog/uno", "Uno"],
      ["/blog/dos", "Dos"],
      ["/blog/dos", "Leer artículo"],
    ]);
  });

  it("closes with a button without an arrow", () => {
    expect(parse(<TripperProfileClosing copy={copy.closing} casualName="Nico" />).querySelector("a svg")).toBeNull();
  });
});
