import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CitySelector from "../CitySelector";
import CountrySelector from "../CountrySelector";

const params = vi.hoisted(() => ({ locale: "es" }));
vi.mock("next/navigation", () => ({ useParams: () => params }));

const COUNTRIES = [
  { code: "AR", name: "Argentina" },
  { code: "AM", name: "Armenia" },
];
const CITIES = [
  { countryCode: "AR", name: "Buenos Aires", placeName: "Buenos Aires, Argentina" },
  { countryCode: "AR", name: "Bahía Blanca", placeName: "Bahía Blanca, Argentina" },
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  params.locale = "es";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => ({ results: url.includes("countries") ? COUNTRIES : CITIES }),
    })),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const input = () => container.querySelector("input")!;
const options = () => Array.from(container.querySelectorAll('[role="option"]'));

function key(k: string) {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: k });
  act(() => {
    input().dispatchEvent(event);
  });
  return event;
}

/** Types into the input and lets the 100ms debounced search resolve. */
async function type(text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => input().focus());
  act(() => {
    setter.call(input(), text);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(150);
  });
}

function Country({ onPick, onKeyDown }: { onPick: (name: string, code: string) => void; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void }) {
  const [value, setValue] = useState("");
  return (
    <CountrySelector
      id="origin-country"
      onChange={(name, code) => {
        setValue(name);
        if (code) onPick(name, code);
      }}
      onKeyDown={onKeyDown}
      value={value}
    />
  );
}

function City({ onSelect }: { onSelect: (name: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <CitySelector
      countryCode="AR"
      id="origin-city"
      onChange={setValue}
      onSelect={(city) => onSelect(city.name)}
      value={value}
    />
  );
}

describe("CountrySelector keyboard and screen readers", () => {
  it("exposes a combobox with a listbox of options", async () => {
    act(() => root.render(<Country onPick={vi.fn()} />));
    await type("Ar");
    expect(input().id).toBe("origin-country");
    expect(input().getAttribute("role")).toBe("combobox");
    expect(input().getAttribute("aria-expanded")).toBe("true");
    const listbox = container.querySelector('[role="listbox"]')!;
    expect(input().getAttribute("aria-controls")).toBe(listbox.id);
    expect(options().map((o) => o.textContent)).toEqual(["Argentina", "Armenia"]);
  });

  it("picks a suggestion with Arrow Down and Enter", async () => {
    const onPick = vi.fn();
    act(() => root.render(<Country onPick={onPick} />));
    await type("Ar");
    key("ArrowDown");
    key("ArrowDown");
    expect(options()[1].getAttribute("aria-selected")).toBe("true");
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[1].id);
    key("ArrowUp");
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[0].id);
    const enter = key("Enter");
    expect(enter.defaultPrevented).toBe(true);
    expect(onPick).toHaveBeenCalledWith("Argentina", "AR");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  it("closes the list with Escape", async () => {
    act(() => root.render(<Country onPick={vi.fn()} />));
    await type("Ar");
    key("Escape");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });

  it("leaves Enter to the caller when no suggestion is highlighted", async () => {
    const onKeyDown = vi.fn();
    const onPick = vi.fn();
    act(() => root.render(<Country onKeyDown={onKeyDown} onPick={onPick} />));
    await type("Ar");
    key("Enter");
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });

  it.each([
    { locale: "es", short: "Escribe al menos 2 caracteres...", none: "No se encontraron países." },
    { locale: "en", short: "Type at least 2 characters...", none: "No countries found." },
  ])("localizes the empty states in $locale", async ({ locale, short, none }) => {
    params.locale = locale;
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ results: [] }) })));
    act(() => root.render(<Country onPick={vi.fn()} />));
    await type("A");
    expect(container.textContent).toContain(short);
    await type("Zz");
    expect(container.textContent).toContain(none);
  });
});

describe("CitySelector keyboard and screen readers", () => {
  it("picks a city with Arrow Down and Enter", async () => {
    const onSelect = vi.fn();
    act(() => root.render(<City onSelect={onSelect} />));
    await type("Ba");
    expect(input().id).toBe("origin-city");
    expect(input().getAttribute("role")).toBe("combobox");
    expect(options()).toHaveLength(2);
    key("ArrowDown");
    key("Enter");
    expect(onSelect).toHaveBeenCalledWith("Buenos Aires");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  it("lists same-name towns in one country without key clashes", async () => {
    const towns = [
      { countryCode: "US", name: "Lisbon", placeName: "Lisbon, Ohio, United States" },
      { countryCode: "US", name: "Lisbon", placeName: "Lisbon, Maine, United States" },
    ];
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ results: towns }) })));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() =>
      root.render(<CitySelector id="avoid" onChange={vi.fn()} value="Lisb" />),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    act(() => input().focus());
    expect(options().map((o) => o.textContent)).toEqual([
      "LisbonLisbon, Ohio, United States",
      "LisbonLisbon, Maine, United States",
    ]);
    expect(error.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    error.mockRestore();
  });

  it("does not announce no results until the debounced request finishes", async () => {
    params.locale = "en";
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ results: [] }) }));
    vi.stubGlobal("fetch", fetchMock);
    act(() => root.render(<City onSelect={vi.fn()} />));
    act(() => input().focus());
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(input(), "Zz");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("No cities found.");
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });
    expect(container.textContent).toContain("No cities found.");
  });

  it("keeps old suggestions from being picked for the new search", async () => {
    const onSelect = vi.fn();
    act(() => root.render(<City onSelect={onSelect} />));
    await type("Ba");
    expect(options()).toHaveLength(2);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(input(), "Zz");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(options()).toHaveLength(0);
    key("ArrowDown");
    key("Enter");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("still picks a city with the mouse", async () => {
    const onSelect = vi.fn();
    act(() => root.render(<City onSelect={onSelect} />));
    await type("Ba");
    act(() => (options()[1] as HTMLElement).click());
    expect(onSelect).toHaveBeenCalledWith("Bahía Blanca");
  });

  it.each([
    { locale: "es", none: "No se encontraron ciudades." },
    { locale: "en", none: "No cities found." },
  ])("localizes the no-results message in $locale", async ({ locale, none }) => {
    params.locale = locale;
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ results: [] }) })));
    act(() => root.render(<City onSelect={vi.fn()} />));
    await type("Zz");
    expect(container.textContent).toContain(none);
  });
});
