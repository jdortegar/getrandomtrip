import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useJourneyDraftDetails } from "@/hooks/useJourneyDraftDetails";
import { useJourneyDraftPreferences } from "@/hooks/useJourneyDraftPreferences";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let container: HTMLDivElement;
let root: Root;
const detailsUrl = {
  originCountry: "AR",
  originCity: "Buenos Aires",
  startDate: "2027-04-01",
  nights: 2,
  transportOrder: ["plane", "train", "bus", "car"],
};
const preferencesUrl = {
  departPref: "morning",
  arrivePref: "any",
  climate: "warm",
  maxTravelTime: "no-limit",
  accommodationType: "any",
};
const updateQuery = vi.fn();
const detailsResult = vi.fn();
const preferencesResult = vi.fn();

function Drafts({
  tab,
  city = "Buenos Aires",
  climate = "warm",
}: {
  tab: string;
  city?: string;
  climate?: string;
}) {
  const details = useJourneyDraftDetails(
    tab,
    {
      ...detailsUrl,
      originCity: city,
      transportOrder: [...detailsUrl.transportOrder],
    },
    updateQuery,
  );
  const preferences = useJourneyDraftPreferences(tab, {
    ...preferencesUrl,
    climate,
  });
  useEffect(() => {
    detailsResult(details);
    preferencesResult(preferences);
  });
  return (
    <output>{`${details.effectiveOriginCity}:${preferences.effectiveClimate}`}</output>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
const details = () =>
  detailsResult.mock.lastCall![0] as ReturnType<typeof useJourneyDraftDetails>;
const preferences = () =>
  preferencesResult.mock.lastCall![0] as ReturnType<
    typeof useJourneyDraftPreferences
  >;

it("preserves unsaved details on equal-value rerenders and flushes once when leaving", () => {
  act(() => root.render(<Drafts tab="details" />));
  expect(details().effectiveOriginCity).toBe("Buenos Aires");
  act(() => details().setDraftOriginCity("Mendoza"));
  act(() => root.render(<Drafts tab="details" />));
  expect(details().effectiveOriginCity).toBe("Mendoza");
  expect(updateQuery).not.toHaveBeenCalled();
  act(() => root.render(<Drafts tab="preferences" />));
  expect(updateQuery).toHaveBeenCalledTimes(1);
  expect(updateQuery).toHaveBeenCalledWith(
    expect.objectContaining({ originCity: "Mendoza", nights: "2" }),
  );
  act(() => root.render(<Drafts tab="preferences" />));
  expect(updateQuery).toHaveBeenCalledTimes(1);
});

it("accepts real URL changes and reseeds details on reentry", () => {
  act(() => root.render(<Drafts tab="details" />));
  act(() => details().setDraftOriginCity("Mendoza"));
  act(() => root.render(<Drafts city="Rosario" tab="details" />));
  expect(details().effectiveOriginCity).toBe("Rosario");
  act(() => root.render(<Drafts city="Rosario" tab="preferences" />));
  act(() => root.render(<Drafts city="Salta" tab="details" />));
  expect(details().effectiveOriginCity).toBe("Salta");
});

it("keeps a preference edit until its URL input actually changes", () => {
  act(() => root.render(<Drafts tab="preferences" />));
  act(() => preferences().setDraftClimate("cold"));
  act(() => root.render(<Drafts tab="preferences" />));
  expect(preferences().effectiveClimate).toBe("cold");
  act(() => root.render(<Drafts climate="temperate" tab="preferences" />));
  expect(preferences().effectiveClimate).toBe("temperate");
});

it("exposes the details draft as liveDetails until the flushed URL lands", () => {
  act(() => root.render(<Drafts tab="budget" />));
  expect(details().liveDetails).toMatchObject({ originCity: "Buenos Aires" });
  act(() => root.render(<Drafts tab="details" />));
  act(() => details().setDraftOriginCity("Mendoza"));
  expect(details().liveDetails).toMatchObject({ originCity: "Mendoza" });
  // Left the tab, flush sent, URL not updated yet: the draft still wins.
  act(() => root.render(<Drafts tab="preferences" />));
  expect(details().effectiveOriginCity).toBe("Buenos Aires");
  expect(details().liveDetails).toMatchObject({ originCity: "Mendoza" });
  // The flush lands: the URL is the source of truth again.
  act(() => root.render(<Drafts city="Mendoza" tab="preferences" />));
  expect(details().liveDetails).toMatchObject({ originCity: "Mendoza" });
  // A later URL change (e.g. "Borrar todo") is reflected, not the old draft.
  act(() => root.render(<Drafts city="" tab="preferences" />));
  expect(details().liveDetails).toMatchObject({ originCity: "" });
});

it("'Borrar todo' on the details step discards the draft instead of flushing it back", () => {
  act(() => root.render(<Drafts tab="details" />));
  act(() => details().setDraftOriginCity("Mendoza"));
  act(() => details().discardDraft());
  // Clear all empties the URL and jumps to the first tab.
  act(() => root.render(<Drafts city="" tab="budget" />));
  expect(updateQuery).not.toHaveBeenCalled();
  expect(details().liveDetails.originCity).toBe("");
  // Coming back reseeds from the (now empty) URL.
  act(() => root.render(<Drafts city="" tab="details" />));
  expect(details().effectiveOriginCity).toBe("");
});

it("still flushes later edits after a discard made on another tab", () => {
  act(() => root.render(<Drafts tab="budget" />));
  act(() => details().discardDraft());
  act(() => root.render(<Drafts tab="details" />));
  act(() => details().setDraftOriginCity("Salta"));
  act(() => root.render(<Drafts tab="preferences" />));
  expect(updateQuery).toHaveBeenCalledWith(
    expect.objectContaining({ originCity: "Salta" }),
  );
});

it.each([
  [["train", "plane"], "train,plane"],
  [[], undefined],
])("flushes the transport ranking %j as %s", (ids, expected) => {
  act(() => root.render(<Drafts tab="details" />));
  act(() => details().setDraftTransportOrder(ids));
  act(() => root.render(<Drafts tab="preferences" />));
  expect(updateQuery).toHaveBeenCalledWith(
    expect.objectContaining({ transportOrder: expected }),
  );
});
