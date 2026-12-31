import { act, type ComponentProps, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/dictionaries/es.json";
import en from "@/dictionaries/en.json";
import { JourneyPreferencesStep } from "../JourneyPreferencesStep";
import JourneySummary from "../JourneySummary";

const nav = vi.hoisted(() => ({
  locale: "en",
  query: "",
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.query),
  useParams: () => ({ locale: nav.locale }),
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const copy = en.journey.preferencesStep;
const noChange = () => {};
const preferenceProps: ComponentProps<typeof JourneyPreferencesStep> = {
  accommodationType: undefined,
  addons: undefined,
  arrivePref: undefined,
  avoidDestinations: [],
  climate: undefined,
  departPref: undefined,
  maxTravelTime: undefined,
  labels: copy,
  openSectionId: "",
  originCity: "",
  originCountry: "",
  onAccommodationTypeChange: noChange,
  onAddonsChange: noChange,
  onAvoidDestinationsChange: noChange,
  onArrivePrefChange: noChange,
  onClimateChange: noChange,
  onDepartPrefChange: noChange,
  onMaxTravelTimeChange: noChange,
  onOpenSection: noChange,
};
const tripper = {
  id: "tripper-1",
  name: "Ana Perez",
  slug: "ana & friends",
  commission: 10,
  availableTypes: ["solo"],
};
const http = vi.fn();
let container: HTMLDivElement;
let root: Root;
function render(node: ReactNode) {
  act(() => root.render(node));
}
function preferences(props: Partial<typeof preferenceProps> = {}) {
  render(<JourneyPreferencesStep {...preferenceProps} {...props} />);
  return container.querySelector("button[aria-expanded]")!.textContent;
}
function summary() {
  render(
    <JourneySummary
      filterOptions={copy.filterOptions}
      summary={en.journey.summary}
      totalsLabels={en.journey.checkout}
      transportLabels={en.journey.detailsStep.transportSelector}
    />,
  );
  const heading = [...container.querySelectorAll("p")].find(
    (el) => el.textContent === en.journey.summary.transportSection,
  )!;
  return heading.parentElement!;
}
beforeEach(() => {
  nav.query = "";
  nav.locale = "en";
  nav.push.mockReset();
  nav.replace.mockReset();
  http.mockReset().mockImplementation(() => {
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", http);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  expect(http).not.toHaveBeenCalled();
});

describe("Journey display memo approvals", () => {
  it("retains journey pricing and edit controls without invented social proof", () => {
    nav.query = "travelType=couple&experience=essenza";
    const onEdit = vi.fn();
    render(
      <JourneySummary
        onEdit={onEdit}
        summary={en.journey.summary}
        totalsLabels={en.journey.checkout}
        transportLabels={en.journey.detailsStep.transportSelector}
      />,
    );
    expect(container.textContent).not.toContain(
      en.journey.summary.favoriteAmongTravelers,
    );
    expect(container.textContent).not.toContain("7.0 (10)");
    expect(container.textContent).toContain("350");
    const edit = [...container.querySelectorAll("button")].find(
      (el) => el.textContent === en.journey.summary.change,
    )!;
    act(() => edit.click());
    expect(onEdit).toHaveBeenCalledWith("travel-type");
    expect(es.journey.summary.favoriteAmongTravelers).not.toBe("");
  });

  it("leaves the filter pricing note to the filters form", () => {
    nav.query = "travelType=couple&experience=essenza";
    render(
      <JourneySummary
        summary={en.journey.summary}
        totalsLabels={en.journey.checkout}
        transportLabels={en.journey.detailsStep.transportSelector}
      />,
    );
    expect(container.textContent).not.toContain(en.journey.summary.importantNote2);
  });

  it("keeps the default summary for empty/default preferences", () => {
    const expected = copy.filtersLabel + copy.filtersSummaryDefault;
    expect(preferences()).toBe(expected);
    expect(
      preferences({
        departPref: "any",
        maxTravelTime: "no-limit",
      }),
    ).toBe(expected);
  });

  it("preserves ordered preference labels", () => {
    const values = {
      departPref: "morning",
      arrivePref: "night",
      maxTravelTime: "3h",
      climate: "cold",
      accommodationType: "hotel-style",
    };
    const expected =
      "FiltersDeparture: Morning, Arrival: Night, Time: Up to 3h, Climate: Cold, Accommodation: Hotel Style";
    expect(preferences(values)).toBe(expected);
  });

  it.each([
    ["plane,bus,ship,train", "1. Plane · 2. Bus · 3. Ship · 4. Train"],
    ["train,plane", "1. Train · 2. Plane"],
    ["train", "Train"],
  ])("shows the transport ranking %s", (order, expected) => {
    nav.query = `transportOrder=${order}`;
    const section = summary();
    expect(section.textContent).toContain(expected);
    expect(section.querySelector("button")?.textContent).toBe(
      en.journey.summary.change,
    );
  });

  it("shows any transport when nothing is ranked", () => {
    const section = summary();
    expect(section.textContent).toContain("Any transport");
    expect(section.querySelector("button")?.textContent).toBe(
      en.journey.summary.add,
    );
  });

  it("refreshes preference copy while retaining raw unknown values", () => {
    expect(preferences({ climate: "custom" })).toBe("FiltersClimate: custom");
    expect(
      preferences({
        climate: "custom",
        labels: { ...copy, filtersSummaryClimate: "Weather" },
      }),
    ).toBe("FiltersWeather: custom");
  });
});
