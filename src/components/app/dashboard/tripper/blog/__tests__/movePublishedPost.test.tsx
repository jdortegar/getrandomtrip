// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NewBlogPostShell } from "../NewBlogPostShell";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import { editorDraftFromForm } from "@/lib/helpers/blog-form";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "es" }),
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));

const copy = es.tripperBlogs.form;
const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")));
let harness: DomHarness;
const buttons = (label: string) => [...document.querySelectorAll("button")].filter((node) => node.textContent === label);

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  harness = createDomHarness();
});
afterEach(() => {
  harness.unmount();
  vi.unstubAllGlobals();
});

function render() {
  harness.render(
    <NewBlogPostShell
      dict={copy}
      initialDraft={editorDraftFromForm({
        coverUrl: "/cover.jpg",
        destinations: [{ city: "Salta", countryCode: "AR" }],
        excuseKey: [],
        faq: [],
        featureAttribution: "",
        featureText: "Una cita",
        gallery: [],
        label: "",
        level: "",
        sections: [],
        status: "published",
        subtitle: "",
        title: "Un viaje",
        travelType: [],
      })}
      initialDraftId="blog-1"
      locale="es"
      source="TRIPPER"
      userBadgeLabels={es.journey.userBadge}
    />,
  );
}
const removeDestination = () =>
  harness.click(document.querySelector(`[aria-label="${copy.destinations.remove}: Salta, Argentina"]`)!);
/** The action bar's last button, after walking to the last tab. */
function goToEnd() {
  for (let i = 1; i < copy.contentTabs.length; i += 1) harness.click(buttons(copy.actionBar.next)[0]!);
}

it("saves a new destination of a published post without sending it to review", async () => {
  render();
  removeDestination();
  goToEnd();
  expect(buttons(copy.actionBar.submitForReview)).toEqual([]);
  harness.click(buttons(copy.editSubmit).at(-1)!);
  expect(document.body.textContent).toContain(copy.saveChangesConfirmBody);
  await act(async () => harness.click(document.querySelectorAll('[role="dialog"] button')[1]!));

  const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
  expect(calls.map(([url]) => url)).toEqual(["/api/tripper/blogs/blog-1"]);
  expect(JSON.parse(calls[0]![1].body as string).destinations).toEqual([]);
  expect(push).toHaveBeenCalled();
});

it("still sends it to review when new content was saved before", async () => {
  render();
  const title = document.querySelector<HTMLInputElement>("#blog-title")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(title, "Otro viaje");
    title.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => harness.click(buttons(copy.editSubmit)[0]!));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  removeDestination();
  goToEnd();
  expect(buttons(copy.actionBar.submitForReview)).toHaveLength(1);
});
