import {
  Suspense,
  act,
  startTransition,
  use,
  useMemo,
  useState,
  type Context,
  type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useJourneySearchParams } from "@/hooks/useJourneySearchParams";
import { useOptimisticQuerySync } from "@/hooks/useQuerySync";
import AvoidGrid from "../AvoidGrid";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

interface NavValue {
  router: { replace: (url: string) => void };
  searchParams: URLSearchParams;
}

const nav = vi.hoisted(() => ({
  ctx: null as unknown as Context<NavValue | null>,
}));

vi.mock("next/navigation", async () => {
  const React = await import("react");
  nav.ctx = React.createContext<NavValue | null>(null);
  return {
    useParams: () => ({ locale: "en" }),
    useRouter: () => React.useContext(nav.ctx)!.router,
    useSearchParams: () => React.useContext(nav.ctx)!.searchParams,
  };
});
vi.mock("@/lib/api/unsplash", () => ({ getCityImage: async () => null }));
vi.mock("@/components/journey/CitySelector", () => ({
  default: ({ onChange, value }: { onChange: (v: string) => void; value: string }) => (
    <input aria-label="city" onChange={(e) => onChange(e.target.value)} value={value} />
  ),
}));

const labels = {
  loading: "Loading",
  empty: "Empty",
  otherDestinationsButton: "Other destinations",
  searchModal: {
    addButton: "Add",
    cancelButton: "Cancel",
    saveDestinationsButton: "Save",
    searchPlaceholder: "Search city...",
    selectedCountTemplate: "{count} / {max}",
    selectedDestinationsHeading: "Selected",
    title: "Add destinations",
  },
};

let lastUrl: string | null;
/** Never settles: every navigation in these tests is still in flight. */
const pendingNavigation = new Promise<void>(() => {});

/** Mirrors the App Router: the new query commits only after the server replies. */
function SlowRouter({ children, initial }: { children: ReactNode; initial: string }) {
  const [query, setQuery] = useState(initial);
  const searchParams = useMemo(() => new URLSearchParams(query), [query]);
  const router = useMemo(
    () => ({
      replace: (url: string) => {
        lastUrl = url;
        startTransition(() => setQuery(url.replace(/^\?/, "")));
      },
    }),
    [],
  );
  return (
    <nav.ctx.Provider value={{ router, searchParams }}>
      <Suspense fallback={null}>
        <ServerRoundTrip pending={query !== initial} />
        {children}
      </Suspense>
    </nav.ctx.Provider>
  );
}

function ServerRoundTrip({ pending }: { pending: boolean }) {
  if (pending) use(pendingNavigation);
  return null;
}

/** The journey's wiring: every filter shares one optimistic query. */
function Journey() {
  const { searchParams, updateQuery } = useOptimisticQuerySync();
  const url = useJourneySearchParams(searchParams);
  return (
    <>
      <button onClick={() => updateQuery({ climate: "warm" })} type="button">
        Warm
      </button>
      <AvoidGrid
        avoidDestinations={url.avoidDestinations}
        labels={labels}
        onAvoidDestinationsChange={(cities) =>
          updateQuery({ avoidDestinations: cities })
        }
        showImages={false}
      />
    </>
  );
}

let container: HTMLDivElement;
let root: Root;

async function renderJourney(initial = "") {
  await act(async () =>
    root.render(
      <SlowRouter initial={initial}>
        <Journey />
      </SlowRouter>,
    ),
  );
}

function button(text: string): HTMLButtonElement {
  const match = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent === text || b.textContent?.startsWith(text),
  );
  if (!match) throw new Error(`No button "${text}"`);
  return match;
}
const click = (element: Element) =>
  act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
const typeCity = (value: string) =>
  act(async () => {
    const input = document.querySelector<HTMLInputElement>('input[aria-label="city"]')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const sentParam = (key: string) =>
  lastUrl === null ? null : new URLSearchParams(lastUrl).get(key);

beforeEach(() => {
  lastUrl = null;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("avoided destination cards", () => {
  it("keeps every city clicked while a navigation is pending", async () => {
    await renderJourney();
    await click(button("Paris"));
    await click(button("Tokyo"));
    await click(button("London"));

    expect(sentParam("avoidDestinations")).toBe("Paris,Tokyo,London");
    expect(button("Paris").getAttribute("aria-pressed")).toBe("true");
    expect(button("London").getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps the city when another filter changes right after", async () => {
    await renderJourney();
    await click(button("Paris"));
    await click(button("Warm"));

    expect(sentParam("avoidDestinations")).toBe("Paris");
    expect(sentParam("climate")).toBe("warm");
  });

  it("deselects a selected city and keeps the rest", async () => {
    await renderJourney("avoidDestinations=Paris,Tokyo");
    await click(button("Paris"));

    expect(sentParam("avoidDestinations")).toBe("Tokyo");
  });
});

describe("avoided destination search", () => {
  const openAndAdd = async (city: string) => {
    await click(button("Other destinations"));
    await typeCity(city);
    await click(button("Add"));
  };

  it("keeps the added cities when closed by clicking outside", async () => {
    await renderJourney("avoidDestinations=Paris");
    await openAndAdd("Salta");
    await click(document.querySelector('[data-component="AvoidSearchModal"] > [aria-hidden]')!);

    expect(sentParam("avoidDestinations")).toBe("Paris,Salta");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("saves a typed city that was not added yet", async () => {
    await renderJourney();
    await click(button("Other destinations"));
    await typeCity("Salta");
    await click(button("Save"));

    expect(sentParam("avoidDestinations")).toBe("Salta");
  });

  it("still discards the added cities on cancel", async () => {
    await renderJourney();
    await openAndAdd("Salta");
    await click(button("Cancel"));

    expect(lastUrl).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
