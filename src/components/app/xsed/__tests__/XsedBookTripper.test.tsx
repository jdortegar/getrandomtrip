import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { XsedBookClient } from "@/components/app/xsed/XsedBookClient";

const steps = vi.hoisted(() => ({
  book: null as null | (() => Promise<void>),
  goTo: null as null | ((tabId: string) => void),
  selectExcuse: null as null | ((key: string) => void),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () =>
    new URLSearchParams("originCountry=Argentina&originCity=Buenos+Aires"),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { email: "traveler@example.com" } },
    status: "authenticated",
  }),
}));
vi.mock("@/components/app/xsed/XsedInternalHero", () => ({
  XsedInternalHero: () => null,
}));
vi.mock("@/components/journey/JourneyContentNavigation", () => ({
  default: () => null,
}));
vi.mock("@/components/journey/JourneyProgressSidebar", () => ({
  default: (props: { onStepClick: (tabId: string) => void }) => {
    steps.goTo = props.onStepClick;
    return null;
  },
}));
vi.mock("@/components/journey/CountrySelector", () => ({
  default: () => null,
}));
vi.mock("@/components/journey/CitySelector", () => ({ default: () => null }));
vi.mock("@/components/journey/ExcuseStep", () => {
  const ExcuseStep = (props: { onSelectExcuse: (key: string) => void }) => {
    steps.selectExcuse = props.onSelectExcuse;
    return null;
  };
  return { default: ExcuseStep, ExcuseStep };
});
vi.mock("@/components/journey/JourneyActionBar", () => {
  const JourneyActionBar = (props: { onGoToCheckout: () => Promise<void> }) => {
    steps.book = props.onGoToCheckout;
    return null;
  };
  return { default: JourneyActionBar, JourneyActionBar };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function bookWith(tripperSlug: string | undefined) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ tripRequest: { id: "trip-1" } }),
  });
  vi.stubGlobal("fetch", fetchMock);
  act(() => {
    root.render(
      <XsedBookClient
        book={en.xsedBook}
        detailsStepLabels={en.journey.detailsStep}
        excuseLabels={en.journey.mainContent}
        excuseTab={en.journey.contentTabs.find((t) => t.id === "excuse")!}
        locale="en"
        tripperSlug={tripperSlug}
        userBadgeLabels={en.journey.userBadge}
      />,
    );
  });
  act(() => steps.goTo?.("pax"));
  act(() => {
    const select =
      container.querySelector<HTMLSelectElement>("#xsed-travel-type")!;
    select.value = "couple";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() => steps.goTo?.("excuse"));
  act(() => steps.selectExcuse?.("any-excuse"));
  await act(async () => {
    await steps.book?.();
  });
  const call = fetchMock.mock.calls.find(
    ([url]) => url === "/api/trip-requests",
  );
  expect(call).toBeDefined();
  return JSON.parse(call![1].body as string) as Record<string, unknown>;
}

it("saves the current landing's Tripper on the XSED booking", async () => {
  expect((await bookWith("carla")).tripper).toBe("carla");
});

it("sends an explicit null with no landing, so a reused draft loses its old Tripper", async () => {
  const body = await bookWith(undefined);
  expect(body).toHaveProperty("tripper", null);
});
