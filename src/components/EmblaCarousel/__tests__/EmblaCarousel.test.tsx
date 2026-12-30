import useEmblaCarousel from "embla-carousel-react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import EmblaCarousel from "../EmblaCarousel";
import {
  createDomHarness,
  type DomHarness,
} from "../../ui/__tests__/test-dom-utils";

vi.mock("embla-carousel-react", () => ({ default: vi.fn() }));

let harness: DomHarness;
const viewportRef = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useEmblaCarousel).mockReturnValue([viewportRef, undefined]);
  harness = createDomHarness();
});

afterEach(() => harness.unmount());

it.each([
  { overflow: "left", viewportClass: "pr-4" },
  { overflow: "right", viewportClass: "pl-4" },
  { overflow: "both", viewportClass: "rt-container" },
  { overflow: undefined, viewportClass: "overflow-hidden" },
] as const)(
  "renders $overflow overflow without edge fades while preserving the scrolling viewport",
  ({ overflow, viewportClass }) => {
    const carousel = (
      <EmblaCarousel overflow={overflow}>
        {[1, 2, 3, 4].map((index) => (
          <article key={index}>Slide {index}</article>
        ))}
      </EmblaCarousel>
    );
    harness.render(carousel);

    // happy-dom omits mask styles from DOM attributes; SSR preserves both CSS forms.
    expect(renderToString(carousel)).not.toContain("mask-image");
    expect(harness.container.querySelectorAll("article")).toHaveLength(4);
    expect(
      harness.container
        .querySelector('[data-component="EmblaCarousel"]')
        ?.classList.contains("overflow-x-clip"),
    ).toBe(true);
    const viewport = viewportRef.mock.lastCall?.[0] as HTMLDivElement;
    expect(viewport).toBeInstanceOf(HTMLDivElement);
    expect(viewport.classList.contains(viewportClass)).toBe(true);
    expect(viewport.classList.contains("overflow-visible")).toBe(
      overflow !== undefined,
    );
  },
);

it("can bleed right without exposing previous slides to the left", () => {
  harness.render(
    <EmblaCarousel bleedRight overflow="right">
      {[1, 2, 3, 4].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );
  const carousel = harness.container.querySelector(
    '[data-component="EmblaCarousel"]',
  );

  expect(carousel?.classList.contains("overflow-x-clip")).toBe(false);
  expect(carousel?.classList.contains("overflow-visible")).toBe(true);
  expect(
    carousel?.classList.contains("[clip-path:inset(-100vh_-100vw_-100vh_0)]"),
  ).toBe(true);
});

it("subtracts the gaps from slide widths when every slide fits in view", () => {
  harness.render(
    <EmblaCarousel overflow="right" slidesPerView={3}>
      {[1, 2, 3].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.className).toContain("@md:flex-[0_0_calc((100%_-_1.5rem)/3)]");
  expect(slide?.className).not.toContain("@md:flex-[0_0_33.3333%]");
});

it("takes the gutters out of slide widths when the row scrolls, so no near-duplicate last snap appears", () => {
  harness.render(
    <EmblaCarousel overflow="right" slidesPerView={3}>
      {[1, 2, 3, 4].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.className).toContain("@md:flex-[0_0_calc((100%_-_1.5rem)/3)]");
});

function mockMeasurement(width: number, wideViewport = false) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        this.cb(
          [{ contentRect: { width } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: wideViewport,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
}

const threeSlides = (
  <EmblaCarousel overflow="right" slidesPerView={3}>
    {[1, 2, 3].map((index) => (
      <article key={index}>Slide {index}</article>
    ))}
  </EmblaCarousel>
);

it("scrolls instead of going static when the slides do not fit a narrow container", () => {
  mockMeasurement(296);
  harness.render(threeSlides);

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.parentElement?.classList.contains("justify-center")).toBe(
    false,
  );
  expect(slide?.className).toContain("@md:flex-[0_0_calc((100%_-_1.5rem)/3)]");
  expect(viewportRef).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  vi.unstubAllGlobals();
});

it("stays static when the slides fit a wide container", () => {
  mockMeasurement(900);
  harness.render(threeSlides);

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.parentElement?.classList.contains("justify-center")).toBe(true);
  expect(viewportRef).not.toHaveBeenCalledWith(expect.any(HTMLDivElement));
  vi.unstubAllGlobals();
});

it("measures on mount when the observer has not reported yet", () => {
  // No painted frame yet: the observer never calls back, only layout is known.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
  const rect = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue({ width: 296 } as DOMRect);
  harness.render(threeSlides);

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.parentElement?.classList.contains("justify-center")).toBe(
    false,
  );
  rect.mockRestore();
  vi.unstubAllGlobals();
});

it("stops scrolling once the last slide is fully visible", () => {
  harness.render(
    <EmblaCarousel>
      {[1, 2, 3, 4, 5, 6].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );
  expect(vi.mocked(useEmblaCarousel).mock.lastCall?.[0]).toMatchObject({
    align: "start",
    containScroll: "trimSnaps",
  });
});

it("still lets a caller override the scroll containment", () => {
  harness.render(
    <EmblaCarousel options={{ containScroll: false }}>
      {[1, 2, 3, 4, 5, 6].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );
  expect(vi.mocked(useEmblaCarousel).mock.lastCall?.[0]).toMatchObject({
    containScroll: false,
  });
});

it("starts the row on the left when asked and every slide fits", () => {
  mockMeasurement(900);
  harness.render(
    <EmblaCarousel slidesPerView={3} staticAlign="start">
      <article>Slide 1</article>
    </EmblaCarousel>,
  );

  const slide = harness.container.querySelector("article")?.parentElement;
  expect(slide?.parentElement?.classList.contains("justify-center")).toBe(false);
  vi.unstubAllGlobals();
});

it("labels its arrows and dots in the page's language and reports slide changes", () => {
  const listeners: Record<string, Array<() => void>> = {};
  const snaps = [0, 1];
  const api = {
    canScrollNext: () => true,
    canScrollPrev: () => false,
    off: vi.fn(() => api),
    on: vi.fn((event: string, listener: () => void) => {
      (listeners[event] ??= []).push(listener);
      return api;
    }),
    scrollSnapList: () => snaps,
    selectedScrollSnap: () => 0,
  };
  vi.mocked(useEmblaCarousel).mockReturnValue([viewportRef, api] as unknown as ReturnType<typeof useEmblaCarousel>);
  const onSlideChange = vi.fn();
  harness.render(
    <EmblaCarousel onSlideChange={onSlideChange}>
      {[1, 2, 3, 4].map((index) => (
        <article key={index}>Slide {index}</article>
      ))}
    </EmblaCarousel>,
  );

  const labels = [...harness.container.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
  expect(labels).toEqual(["Anterior", "Siguiente", "Ir a la tarjeta 1", "Ir a la tarjeta 2"]);
  expect(onSlideChange).not.toHaveBeenCalled();
  listeners.select.forEach((listener) => listener());
  expect(onSlideChange).toHaveBeenCalledOnce();
});
