import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TransportSelector from "@/components/journey/TransportSelector";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;
const onChange = vi.fn();

function Harness({ initial = [], dict = en }: { initial?: string[]; dict?: typeof en | typeof es }) {
  const [value, setValue] = useState(initial);
  return (
    <TransportSelector
      labels={dict.journey.detailsStep.transportSelector}
      onChange={(ids) => {
        onChange(ids);
        setValue(ids);
      }}
      value={value}
    />
  );
}

beforeEach(() => {
  onChange.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const card = (id: string) =>
  container.querySelector<HTMLButtonElement>(`[data-transport-id="${id}"]`)!;
const tap = (id: string) => act(() => card(id).click());

describe("TransportSelector", () => {
  it("starts with nothing ranked, meaning any transport", () => {
    act(() => root.render(<Harness />));
    expect(container.textContent).toContain("Any transport");
    expect(container.textContent).not.toContain("Start over");
    expect(card("train").getAttribute("aria-label")).toBe(
      "Train, not chosen. Tap to set as preference 1.",
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ranks cards in tap order and fills in the last one", () => {
    act(() => root.render(<Harness />));
    tap("train");
    expect(onChange).toHaveBeenLastCalledWith(["train"]);
    tap("plane");
    expect(onChange).toHaveBeenLastCalledWith(["train", "plane"]);
    tap("bus");
    expect(onChange).toHaveBeenLastCalledWith(["train", "plane", "bus", "ship"]);
    expect(card("ship").getAttribute("aria-label")).toBe(
      "Ship, preference 4. Tap to remove.",
    );
  });

  it("removes a ranked card and moves the rest up", () => {
    act(() => root.render(<Harness initial={["train", "plane", "bus", "ship"]} />));
    tap("train");
    expect(onChange).toHaveBeenLastCalledWith(["plane", "bus", "ship"]);
  });

  it("goes back to no preference on start over", () => {
    act(() => root.render(<Harness initial={["train", "plane"]} />));
    const reset = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Start over",
    )!;
    act(() => reset.click());
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("explains itself in Spanish", () => {
    act(() => root.render(<Harness dict={es} />));
    expect(container.textContent).toContain("Toca las opciones en tu orden de preferencia");
    expect(container.textContent).toContain("Cualquier transporte");
  });
});
