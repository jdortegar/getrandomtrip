// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";

const copy = es.tripperPublicProfile.atlas;
let harness: DomHarness;

const panel = () => harness.container.querySelector('[data-component="TripperProfileAtlasPanel"]')!;
const rows = () => [...panel().querySelectorAll("details")];
const toggle = (index: number) => harness.click(rows()[index].querySelector("summary")!);
const openRows = () => rows().map((row) => row.open);

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  harness = createDomHarness();
  harness.render(
    <TripperProfileAtlas
      copy={copy}
      casualName="Ana"
      locale="es"
      places={[
        { city: "Oaxaca", countryCode: "MX", id: "1", isLocalExpert: false },
        { city: "Mendoza", countryCode: "AR", id: "2", isLocalExpert: false },
        { city: "Bariloche", countryCode: "AR", id: "3", isLocalExpert: false },
      ]}
      stories={[]}
    />,
  );
});
afterEach(() => {
  harness.unmount();
  vi.unstubAllGlobals();
});

it("lists each country once, closed, with its number of places", () => {
  expect(rows().map((row) => row.querySelector("summary")!.textContent)).toEqual(["México1 localidad", "Argentina2 localidades"]);
  expect(openRows()).toEqual([false, false]);
  expect(rows()[1].querySelector("ul")!.textContent).toBe("MendozaBariloche");
});

it("opens one country at a time and closes it when tapped again", () => {
  toggle(0);
  expect(openRows()).toEqual([true, false]);
  toggle(1);
  expect(openRows()).toEqual([false, true]);
  toggle(1);
  expect(openRows()).toEqual([false, false]);
});

it("closes the open country when the whole map is shown again", () => {
  toggle(0);
  harness.click(harness.container.querySelector(`[aria-label="${copy.zoomReset}"]`)!);
  expect(openRows()).toEqual([false, false]);
});

it("adds the place of an article to the map with a link to read it", () => {
  harness.render(
    <TripperProfileAtlas
      copy={copy}
      casualName="Ana"
      locale="es"
      places={[{ city: "Oaxaca", countryCode: "MX", id: "1", isLocalExpert: false }]}
      stories={[
        { category: "", destinations: [{ city: "Salta", countryCode: "AR" }], href: "/blog/salta", id: "a", imageUrl: "", title: "Salta" },
      ]}
    />,
  );
  expect(rows()).toHaveLength(2);
  expect(harness.container.textContent).toContain("2 países · 2 lugares");
  const link = rows()[1].querySelector("a")!;
  expect(link.textContent).toBe(copy.readArticle);
  expect(link.getAttribute("href")).toBe("/blog/salta");
});
