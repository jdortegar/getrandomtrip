import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { JourneyDetailsStep } from "@/components/journey/JourneyDetailsStep";


(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const baseProps = {
  nights: 5,
  onNightsChange: vi.fn(),
  onOpenSection: vi.fn(),
  onOriginCityChange: vi.fn(),
  onOriginCountryChange: vi.fn(),
  onPaxAdultsChange: vi.fn(),
  onPaxMinorsChange: vi.fn(),
  onPaxPetsChange: vi.fn(),
  onStartDateChange: vi.fn(),
  onTransportOrderChange: vi.fn(),
  openSectionId: "origin",
  originCity: "",
  originCountry: "",
  paxAdults: 3,
  paxMinors: 1,
  paxPets: 2,
  startDate: undefined,
  transportOrder: [],
};

function renderStep(travelType: string, openSectionId = "origin") {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <JourneyDetailsStep
        {...baseProps}
        openSectionId={openSectionId}
        travelType={travelType}
      />,
    );
  });
  return { container, root };
}

describe("JourneyDetailsStep — Travellers substep", () => {
  it("renders Travellers as a collapsible accordion trigger, same as Origin/Dates/Transport", () => {
    const { container, root } = renderStep("group");

    // "Viajeros" is the dropdown trigger label, not a plain heading — it
    // must be inside a Radix accordion trigger button with a data-state,
    // just like the Origin/Dates/Transport triggers.
    const paxLabel = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent === "Viajeros",
    );
    expect(paxLabel).toBeTruthy();
    expect(paxLabel?.closest("button")).toBeTruthy();
    expect(paxLabel?.closest("[data-state]")).toBeTruthy();

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("shows Adults + Minors (no Pets) for group", () => {
    const { container, root } = renderStep("group", "pax");
    expect(container.querySelector("#pax-adults")).toBeTruthy();
    expect(container.querySelector("#pax-minors")).toBeTruthy();
    expect(container.querySelector("#pax-pets")).toBeNull();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("shows Adults + Minors (no Pets) for family", () => {
    const { container, root } = renderStep("family", "pax");
    expect(container.querySelector("#pax-adults")).toBeTruthy();
    expect(container.querySelector("#pax-minors")).toBeTruthy();
    expect(container.querySelector("#pax-pets")).toBeNull();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("shows Adults + Pets (no Minors) for paws", () => {
    const { container, root } = renderStep("paws", "pax");
    expect(container.querySelector("#pax-adults")).toBeTruthy();
    expect(container.querySelector("#pax-pets")).toBeTruthy();
    expect(container.querySelector("#pax-minors")).toBeNull();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("renders no Travellers block at all for travel types outside scope (e.g. couple)", () => {
    const { container, root } = renderStep("couple");
    expect(container.querySelector("#pax-adults")).toBeNull();
    expect(container.querySelector("#pax-minors")).toBeNull();
    expect(container.querySelector("#pax-pets")).toBeNull();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("uses plain number inputs (CountNumberInput), not the +/- QuantityStepper", () => {
    const { container, root } = renderStep("group", "pax");
    // QuantityStepper renders increase/decrease buttons with aria-labels;
    // the new plain inputs must not.
    expect(container.querySelector('[aria-label*="adultos" i]')).toBeNull();
    expect(container.querySelector('[aria-label*="Increase"]')).toBeNull();
    const adultsInput = container.querySelector(
      "#pax-adults",
    ) as HTMLInputElement | null;
    expect(adultsInput?.tagName).toBe("INPUT");
    expect(adultsInput?.value).toBe("3");
    act(() => {
      root.unmount();
    });
    container.remove();
  });
});

describe("JourneyDetailsStep — Origin", () => {
  function type(input: HTMLInputElement, text: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const settle = () => act(() => new Promise((r) => setTimeout(r, 250)));

  it("sets origin only from a picked suggestion, never from half-typed text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        json: async () => ({
          results: url.includes("/countries")
            ? [{ code: "AR", name: "Argentina" }]
            : [{ countryCode: "AR", name: "Buenos Aires", placeName: "Buenos Aires" }],
        }),
        ok: true,
      })),
    );
    const onOriginCountryChange = vi.fn();
    const onOriginCityChange = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const render = (originCountry: string, originCity: string) =>
      act(() => {
        root.render(
          <JourneyDetailsStep
            {...baseProps}
            onOriginCityChange={onOriginCityChange}
            onOriginCountryChange={onOriginCountryChange}
            originCity={originCity}
            originCountry={originCountry}
            travelType="couple"
          />,
        );
      });
    const inputs = () => container.querySelectorAll<HTMLInputElement>("input[type=text]");
    const option = (name: string) =>
      Array.from(container.querySelectorAll<HTMLElement>('[role="option"]')).find((b) => b.textContent?.startsWith(name))!;
    const hint = () => container.textContent?.includes("Elige una opción de la lista.");

    render("", "");
    act(() => type(inputs()[0], "Argen"));
    await settle();
    expect(onOriginCountryChange).not.toHaveBeenCalledWith("Argen");
    expect(inputs()[0].value).toBe("Argen");
    expect(hint()).toBe(true);

    act(() => option("Argentina").click());
    expect(onOriginCountryChange).toHaveBeenLastCalledWith("Argentina");
    render("Argentina", "");
    act(() => type(inputs()[1], "Buen"));
    await settle();
    expect(onOriginCityChange).not.toHaveBeenCalledWith("Buen");

    act(() => option("Buenos Aires").click());
    expect(onOriginCityChange).toHaveBeenLastCalledWith("Buenos Aires");
    render("Argentina", "Buenos Aires");
    expect(hint()).toBe(false);

    // Editing a picked city clears origin but keeps the typed text.
    act(() => type(inputs()[1], "Buenos Ai"));
    expect(onOriginCityChange).toHaveBeenLastCalledWith("");
    render("Argentina", "");
    expect(inputs()[1].value).toBe("Buenos Ai");

    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
});
