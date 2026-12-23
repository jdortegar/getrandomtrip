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

function Step({ step, stories }: { step: TripperProfileStepId; stories: TripperProfileStoryOption[] }) {
  const [value, setValue] = useState(content);
  useEffect(() => onContent(value), [value]);
  return (
    <TripperProfileEditorStep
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
  content = buildEmptyProfileContent("es");
  onContent = (next) => {
    content = next;
  };
});
afterEach(() => dom.unmount());

describe("the fields of each step, as in the prototype", () => {
  it("identity: the link goes between the city and the intro line, in the same card", () => {
    show("identity");
    expect(fields()).toEqual(["profile-name", "profile-country", "profile-city", "profile-slug", "profile-headline"]);
    expect(cards()).toHaveLength(2);
    expect(cards()[0].querySelector("#profile-slug")).not.toBeNull();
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

  it("media: videos and posts, the photo gallery, then the two links #372 keeps", () => {
    show("media");
    expect(fields()).toEqual(["media-provider", "media-linkedin", "media-website"]);
    const text = dom.container.textContent!;
    const order = [copy.media.addLabel, copy.media.gallery.title, copy.media.otherTitle].map((part) => text.indexOf(part));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).not.toContain(-1);
  });

  it("gallery: adds photos and videos with their captions, up to the limit", async () => {
    const stored = (id: string) => ({ caption: { en: "", es: "" }, id, kind: "photo" as const, url: `/${id}.jpg` });
    content = { ...content, gallery: ["1", "2", "3", "4", "5", "6"].map(stored) };
    onFile.mockImplementation(async (file: File) => `/up/${file.name}`);
    show("media");
    const input = document.getElementById("gallery-add")!.parentElement!.querySelector<HTMLInputElement>('input[type="file"]')!;
    const files = [
      new File(["a"], "a.jpg", { type: "image/jpeg" }),
      new File(["b"], "b.mp4", { type: "video/mp4" }),
      new File(["c"], "c.jpg", { type: "image/jpeg" }),
    ];
    Object.defineProperty(input, "files", { value: files });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(onFile.mock.calls.map(([file, kind]) => [file.name, kind])).toEqual([["a.jpg", "image"], ["b.mp4", "video"]]);
    expect(content.gallery.slice(6).map(({ kind, url }) => [kind, url])).toEqual([["photo", "/up/a.jpg"], ["video", "/up/b.mp4"]]);
    expect((document.getElementById("gallery-add") as HTMLButtonElement).disabled).toBe(true);

    type(`gallery-${content.gallery[6].id}-caption`, "Una tarde");
    expect(content.gallery[6].caption.es).toBe("Una tarde");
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

  it("stories: without posts, only the last look is left", () => {
    show("stories");
    expect(fields()).toEqual([]);
    expect(dom.container.textContent).not.toContain(copy.stories.growNoteTitle);
    expect(dom.container.textContent).toContain(copy.stories.finalTitle);
  });
});

describe("the places step", () => {
  it("asks only for the country and the city", () => {
    show("atlas");
    expect(fields()).toEqual(["atlas-country", "atlas-city"]);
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
