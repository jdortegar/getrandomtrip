// @vitest-environment happy-dom
import { act, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BlogDestinationsField } from "../steps/BlogDestinationsField";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import { blogEditorDraftSignature, emptyBlogEditorDraft, onlyDestinationsChanged } from "@/lib/helpers/blog-form";
import type { BlogDestination } from "@/types/blog";

const copy = es.tripperBlogs.form.destinations;
let harness: DomHarness;
const onSave = vi.fn();
const saved = () => onSave.mock.lastCall?.[0] as BlogDestination[] | undefined;

function Field({ initial }: { initial: BlogDestination[] }) {
  const [value, setValue] = useState(initial);
  function handleChange(next: BlogDestination[]) {
    onSave(next);
    setValue(next);
  }
  return <BlogDestinationsField copy={copy} locale="es" onChange={handleChange} value={value} />;
}
function type(id: string, text: string) {
  const input = harness.container.querySelector<HTMLInputElement>(`#${id}`)!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const add = () =>
  harness.click([...harness.container.querySelectorAll("button")].find((node) => node.textContent === copy.add)!);

beforeEach(() => {
  onSave.mockClear();
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("[]"))));
  harness = createDomHarness();
});
afterEach(() => {
  harness.unmount();
  vi.unstubAllGlobals();
});

it("adds a country with a city, says when it is repeated and removes it", () => {
  harness.render(<Field initial={[]} />);
  type("blog-destination-country", "Argentina");
  type("blog-destination-city", "Salta");
  add();
  expect(saved()).toEqual([{ city: "Salta", countryCode: "AR" }]);
  expect(harness.container.textContent).toContain("Salta, Argentina");

  type("blog-destination-city", "salta");
  add();
  expect(saved()).toHaveLength(1);
  expect(harness.container.textContent).toContain(copy.duplicate);

  harness.click(harness.container.querySelector(`[aria-label="${copy.remove}: Salta, Argentina"]`)!);
  expect(saved()).toEqual([]);
});

it("asks for a country before adding", () => {
  harness.render(<Field initial={[]} />);
  add();
  expect(onSave).not.toHaveBeenCalled();
  expect(harness.container.textContent).toContain(copy.pickCountry);
});

it("tells a change of destinations apart from a change of content", () => {
  const draft = emptyBlogEditorDraft("es");
  const before = blogEditorDraftSignature(draft);
  const moved = { ...draft, destinations: [{ countryCode: "AR" }] };
  expect(onlyDestinationsChanged(before, blogEditorDraftSignature(moved))).toBe(true);
  expect(onlyDestinationsChanged(before, blogEditorDraftSignature({ ...moved, label: "x" }))).toBe(false);
  expect(onlyDestinationsChanged(before, before)).toBe(false);
});
