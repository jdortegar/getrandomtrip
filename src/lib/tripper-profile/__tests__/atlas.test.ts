import { describe, expect, it } from "vitest";
import { atlasPlaces, separateMarkers } from "@/lib/tripper-profile/atlas";
import type { TripperProfilePlace, TripperProfileStoryOption } from "@/types/tripper";

const place = (id: string, countryCode: string, city?: string): TripperProfilePlace => ({
  countryCode,
  id,
  isLocalExpert: false,
  ...(city ? { city } : {}),
});
const story = (id: string, ...destinations: NonNullable<TripperProfileStoryOption["destinations"]>) =>
  ({ category: "", destinations, href: `/${id}`, id, imageUrl: "", title: id }) as TripperProfileStoryOption;
const summary = (places: TripperProfilePlace[], stories: TripperProfileStoryOption[]) =>
  atlasPlaces(places, stories).map((item) => [item.countryCode, item.city ?? "", item.stories.map(({ id }) => id).join()]);

describe("atlasPlaces", () => {
  it("links the articles about the same city and country, whatever the accents", () => {
    expect(
      summary(
        [place("1", "AR", "Córdoba"), place("2", "ES", "Córdoba"), place("3", "AR", "Mendoza")],
        [
          story("a", { city: " cordoba", countryCode: "AR" }),
          story("b", { city: "Córdoba", countryCode: "AR" }, { city: "Mendoza", countryCode: "AR" }),
        ],
      ),
    ).toEqual([["AR", "Córdoba", "a,b"], ["ES", "Córdoba", ""], ["AR", "Mendoza", "b"]]);
  });

  it("adds the places of the articles that are not on the map yet, once each", () => {
    expect(
      summary(
        [place("1", "AR", "Mendoza")],
        [
          story("a", { city: "Salta", countryCode: "AR" }, { countryCode: "JP" }),
          story("b", { city: "salta ", countryCode: "AR" }),
        ],
      ),
    ).toEqual([["AR", "Mendoza", ""], ["AR", "Salta", "a,b"], ["JP", "", "a"]]);
  });

  it("keeps the articles about a whole country apart from its cities", () => {
    expect(summary([place("1", "AR", "Mendoza")], [story("country", { countryCode: "AR" })])).toEqual([
      ["AR", "Mendoza", ""],
      ["AR", "", "country"],
    ]);
  });

  it("replaces a country without cities by the city of its article", () => {
    expect(summary([place("1", "AR")], [story("a", { city: "Salta", countryCode: "AR" })])).toEqual([["AR", "Salta", "a"]]);
  });

  it("leaves out articles without a destination", () => {
    expect(summary([place("1", "AR", "Mendoza")], [story("none")])).toEqual([["AR", "Mendoza", ""]]);
  });
});

describe("separateMarkers", () => {
  it("keeps every pair of numbers readable", () => {
    const markers = separateMarkers([{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 12, y: 12 }, { x: 10, y: 10 }], 40);
    for (const [i, a] of markers.entries())
      for (const b of markers.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(37);
  });
});
