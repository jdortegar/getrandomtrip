import { act, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { buildEmptyProfileContent } from "@/lib/tripper-profile/content";
import type { TripperProfileStepId, TripperProfileStoryOption } from "@/types/tripper";
import type { TripperProfileContent } from "@/types/tripperProfile";
import { TripperProfileEditorStep } from "../../TripperProfileEditorStep";

const copy = es.tripperProfileEditor as TripperProfileEditorDict;
let dom: DomHarness;
let content: TripperProfileContent;
let onContent: (content: TripperProfileContent) => void;
const onFile = vi.fn();

function Step({ blogHref, step, stories }: { blogHref?: string; step: TripperProfileStepId; stories: TripperProfileStoryOption[] }) {
  const [value, setValue] = useState(content);
  useEffect(() => onContent(value), [value]);
  return (
    <TripperProfileEditorStep
      blogHref={blogHref}
      content={value}
      copy={copy}
      locale="es"
      onChange={setValue}
      onFile={onFile}
      onPreview={vi.fn()}
      onSlugSave={vi.fn()}
      slug="ana"
      step={step}
      stories={stories}
      textLocale="es"
    />
  );
}
const show = (step: TripperProfileStepId, stories: TripperProfileStoryOption[] = []) =>
  dom.render(<Step step={step} stories={stories} />);

/** Ids of the visible fields, in the order they appear. */
const fields = () =>
  [...dom.container.querySelectorAll('input:not([type="file"]), select, textarea')].map((field) => field.id || field.getAttribute("name"));
/** Answers the place searches the Journey pickers make. */
const places = vi.fn(async (input: string) => {
  const url = new URL(input, "http://localhost");
  const results = url.pathname.endsWith("countries")
    ? [{ code: "CL", name: "Chile" }]
    : [{ countryCode: url.searchParams.get("countryCode"), name: "Valparaíso", placeName: "Valparaíso, Chile" }];
  return { json: async () => ({ results }), ok: true };
});
async function pick(id: string, query: string, option: string) {
  act(() => document.getElementById(id)!.focus());
  type(id, query);
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(dom.container.querySelector('[role="option"]')).not.toBeNull();
  });
  dom.click([...dom.container.querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent!.startsWith(option))!);
}
const cards = () => [...dom.container.querySelectorAll('[data-component="PanelCard"]')];
const button = (label: string) =>
  [...dom.container.querySelectorAll("button")].find(
    (item) => item.textContent?.trim() === label || item.getAttribute("aria-label") === label,
  )!;
function type(id: string, value: string) {
  const input = document.getElementById(id) as HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  dom = createDomHarness();
  onFile.mockReset();
  places.mockClear();
  vi.stubGlobal("fetch", places);
  content = buildEmptyProfileContent("es");
  onContent = (next) => {
    content = next;
  };
});
afterEach(() => {
  dom.unmount();
  vi.unstubAllGlobals();
});

describe("the fields of each step, as in the prototype", () => {
  it("identity: the link goes between the city and the intro line, in the same card", () => {
    show("identity");
    expect(fields()).toEqual(["profile-name", "profile-short-name", "profile-country", "profile-city", "profile-slug", "profile-headline"]);
    expect(cards()).toHaveLength(2);
    expect(cards()[0].querySelector("#profile-slug")).not.toBeNull();
  });

  it("identity: country and city are searched as in the Journey", async () => {
    content = { ...content, city: "Mendoza", countryCode: "AR" };
    show("identity");
    const country = document.getElementById("profile-country") as HTMLInputElement;
    expect(country.value).toBe("Argentina");

    await pick("profile-country", "chi", "Chile");
    expect(content).toMatchObject({ city: "", countryCode: "CL" });

    await pick("profile-city", "valp", "Valparaíso");
    expect(content.city).toBe("Valparaíso");
    expect(places.mock.calls.at(-1)![0]).toContain("countryCode=CL");
  });

  it("identity: retyping the same country keeps the city, and an unknown one is not stored", () => {
    content = { ...content, city: "Mendoza", countryCode: "AR" };
    show("identity");
    type("profile-country", "Argen");
    expect(content).toMatchObject({ city: "Mendoza", countryCode: "" });
    expect(dom.container.textContent).toContain(copy.common.pickCountry);
    type("profile-country", "argentina");
    expect(content).toMatchObject({ city: "Mendoza", countryCode: "AR" });
  });

  it("travel types: one row per type, with the photo beside its fields", () => {
    show("travelerTypes");
    const rows = [...dom.container.querySelectorAll('[data-component="TravelerTypeCard"]')];
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual(
      ["solo", "couple", "group", "family", "honeymoon", "paws"].map(
        (key) => copy.travelerTypes.types[key as keyof typeof copy.travelerTypes.types].label,
      ),
    );
    for (const row of rows) {
      expect(row.querySelector("img")).not.toBeNull();
      expect(row.textContent).toContain(copy.travelerTypes.image.change);
      expect(row.textContent).toContain(copy.travelerTypes.image.hint);
    }
  });

  it("identity: a profile saved without a short name can add one and remove it", () => {
    show("identity");
    expect((document.getElementById("profile-short-name") as HTMLInputElement).value).toBe("");
    type("profile-short-name", "The Panamericana");
    expect(content.shortName).toBe("The Panamericana");
    type("profile-short-name", "");
    expect(content.shortName).toBe("");
  });

  it("about you", () => {
    show("perspective");
    expect(fields()).toEqual([
      "profile-bio-title",
      "profile-bio-lead",
      "profile-bio-body",
      "profile-bio-more",
      "profile-affinity-custom",
    ]);
  });

  it("media: only videos and posts", () => {
    show("media");
    expect(fields()).toEqual(["media-provider"]);
    expect(dom.container.querySelectorAll("[data-component=MediaStep] section, [data-component=MediaStep] > *")).toHaveLength(1);
  });

  it("stories: the chosen ones are ordered in the same card, above the list", () => {
    content = { ...content, featuredStoryIds: ["b"] };
    show("stories", [
      { category: "Rutas", href: "#", id: "a", imageUrl: "/a.jpg", title: "Una ruta" },
      { category: "Mesas", href: "#", id: "b", imageUrl: "/b.jpg", title: "Una mesa" },
    ]);
    expect(cards()).toHaveLength(1);
    const text = cards()[0].textContent!;
    const order = [copy.stories.searchLabel, copy.stories.orderTitle, "Una ruta", copy.stories.growNoteTitle].map((part) =>
      text.indexOf(part),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).not.toContain(-1);
  });

  it("stories: without posts, says so and links to the blog", () => {
    dom.render(<Step blogHref="/dashboard/tripper/blog" step="stories" stories={[]} />);
    expect(dom.container.textContent).toContain(copy.stories.emptyTitle);
    const link = dom.container.querySelector("a");
    expect([link?.textContent, link?.getAttribute("href"), link?.target]).toEqual([copy.stories.emptyCta, "/dashboard/tripper/blog", "_blank"]);
  });

  it("stories: an admin sees the notice without a link to their own blog", () => {
    show("stories");
    expect(dom.container.textContent).toContain(copy.stories.emptyTitle);
    expect(dom.container.querySelector("a")).toBeNull();
    expect(fields()).toEqual([]);
    expect(dom.container.textContent).not.toContain(copy.stories.growNoteTitle);
    expect(dom.container.textContent).toContain(copy.stories.finalTitle);
  });
});

describe("social content without a cover", () => {
  const item = { id: "m1", isVisible: true, posterUrl: "", provider: "instagram" as const, title: { en: "", es: "Uno" }, url: "" };

  it("says the cover is missing, except for an uploaded video or once there is one", () => {
    content.mediaItems = [item, { ...item, id: "m2", posterUrl: "/cover.webp" }, { ...item, id: "m3", provider: "upload" }];
    show("media");
    const rows = [...dom.container.querySelectorAll('[data-component="MediaItemEditor"]')].map((row) => row.textContent);
    expect(rows.map((text) => text!.includes("Falta portada"))).toEqual([true, false, false]);
  });
});

describe("the places step", () => {
  it("counts one country and one place in the singular", () => {
    content.places = [{ city: "Oaxaca", coordinates: null, countryCode: "MX", id: "1", isLocalExpert: false }];
    show("atlas");
    expect(dom.container.textContent).toContain("1 país · 1 localidad");
    expect(dom.container.textContent).not.toContain("1 localidades");
  });

  it("asks only for the country and the city", () => {
    show("atlas");
    expect(fields()).toEqual(["atlas-country", "atlas-city"]);
  });

  it("adds a picked country and city", async () => {
    show("atlas");
    await pick("atlas-country", "chi", "Chile");
    await pick("atlas-city", "valp", "Valparaíso");
    dom.click(button(copy.atlas.addCta));
    expect(content.places).toMatchObject([{ city: "Valparaíso", coordinates: null, countryCode: "CL" }]);
  });

  it("adds places by typing the country, and groups them by country", () => {
    show("atlas");
    dom.click(button(copy.atlas.addCta));
    expect(dom.container.textContent).toContain(copy.atlas.pickCountry);

    type("atlas-country", "argentina");
    type("atlas-city", "Mendoza");
    dom.click(button(copy.atlas.addCta));
    expect(dom.container.textContent).toContain(copy.atlas.added);
    type("atlas-city", "Salta");
    dom.click(button(copy.atlas.addCta));

    const groups = dom.container.querySelectorAll("details");
    expect(groups).toHaveLength(1);
    expect(groups[0].open).toBe(true);
    expect(groups[0].textContent).toContain("Argentina");
    expect(groups[0].textContent).toContain("2 localidades");

    dom.click(button(`${copy.common.remove}: Argentina`));
    expect(content.places).toEqual([]);
    expect(dom.container.textContent).toContain(copy.atlas.listEmpty);
  });
});
