import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RevealPreviewAction } from "@/components/app/admin/trip-fulfillment/RevealPreviewAction";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminTripRequest, AssignableExperience } from "@/lib/admin/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const copy = en.adminTripEditModal.revealPreview;
const experience: AssignableExperience = {
  destinationCity: "Junín",
  destinationCountry: "Argentina",
  heroImage: null,
  id: "B",
  teaser: "A pause on the road.",
  title: "Two days to share the road",
};
const trip = {
  actualDestination: "Mendoza, Argentina",
  experienceId: "A",
  id: "trip",
  nights: 2,
  status: "CANCELLED",
  user: { email: "t@example.test", id: "u", locale: "es", name: "T" },
} as unknown as AdminTripRequest;

let host: HTMLDivElement;
let root: Root;
const fetchMock = vi.fn();
const setItem = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", { getItem: () => null, setItem });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function render(
  selected: AssignableExperience | null = experience,
  data: AdminTripRequest = trip,
) {
  act(() =>
    root.render(
      <RevealPreviewAction
        copy={copy}
        experience={selected}
        locale="en"
        trip={data}
      />,
    ),
  );
}
const button = (label: string) =>
  [...document.querySelectorAll("button")].find((node) =>
    node.textContent?.includes(label),
  );
const dialog = () => document.querySelector('[role="dialog"]');
const click = (label: string) => act(() => button(label)!.click());
function skipToEnd(reveal = es.tripItinerary.boardReveal) {
  click(reveal.cta);
  click(reveal.skip);
}

it("is disabled until an experience is selected", () => {
  render(null);
  expect(button(copy.action)!.disabled).toBe(true);
});

it("plays the unsaved selection in the traveler's language", () => {
  render();
  click(copy.action);
  expect(dialog()!.textContent).toContain(copy.unsaved);
  skipToEnd();
  expect(dialog()!.querySelector("h1")!.textContent).toBe("Junín.");
  expect(dialog()!.textContent).toContain(
    es.tripItinerary.hero.eyebrowNextStory,
  );
});

it("falls back to the admin language and hides the unsaved note when saved", () => {
  render(
    { ...experience, id: "A" },
    { ...trip, user: { ...trip.user, locale: null } },
  );
  click(copy.action);
  expect(dialog()!.textContent).not.toContain(copy.unsaved);
  skipToEnd(en.tripItinerary.boardReveal);
  expect(dialog()!.querySelector("h1")!.textContent).toBe("Mendoza.");
});

it("replays from the ready screen and closes", () => {
  render();
  click(copy.action);
  expect(button(copy.replay)).toBeUndefined();
  skipToEnd();
  click(copy.replay);
  expect(
    dialog()!
      .querySelector('[data-component="TripBoardReveal"]')!
      .getAttribute("data-phase"),
  ).toBe("ready");
  click(copy.close);
  expect(dialog()).toBeNull();
});

it("has no side effects: no request, no seen flag, no navigation", () => {
  render();
  click(copy.action);
  skipToEnd();
  const explore = dialog()!.querySelector("a")!;
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  act(() => void explore.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(setItem).not.toHaveBeenCalled();
});
