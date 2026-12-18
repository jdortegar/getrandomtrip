import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { DestinationCountryField } from "../DestinationCountryField";

vi.mock("next/navigation", () => ({ useParams: () => ({ locale: "en" }) }));
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const onChange = vi.fn();

function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DestinationCountryField
        id="country"
        label="Country"
        onChange={(code) => {
          onChange(code);
          setValue(code);
        }}
        value={value}
      />
      <button onClick={() => setValue("")}>Reset</button>
    </>
  );
}
const input = () => host.querySelector<HTMLInputElement>("#country")!;
function type(text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input(), text);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const blur = () =>
  act(() => {
    input().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  });

beforeEach(() => {
  onChange.mockReset();
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ results: [{ name: "Australia", code: "AU" }] }),
    ),
  );
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root.render(<Harness />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("stores the ISO code of the picked suggestion and clears when reset", async () => {
  type("austr");
  expect(onChange).toHaveBeenLastCalledWith("");
  await act(async () => vi.advanceTimersByTimeAsync(150));
  act(() => host.querySelector<HTMLElement>('[role="option"]')!.click());
  expect(onChange).toHaveBeenLastCalledWith("AU");
  expect(input().value).toBe("Australia");
  act(() => host.querySelector("button")!.click());
  expect(input().value).toBe("");
});

it("accepts a full country name typed without picking it", () => {
  type("australia");
  blur();
  expect(onChange).toHaveBeenLastCalledWith("AU");
  expect(input().value).toBe("Australia");
});

it("asks to choose from the list when the text is not a country", () => {
  type("Atlantis");
  blur();
  expect(onChange).toHaveBeenLastCalledWith("");
  expect(input().getAttribute("aria-invalid")).toBe("true");
  expect(host.textContent).toContain(
    en.adminTripFulfillment.addDocument.countryUnresolved,
  );
});

it("shows the name of a saved code and unsets it once edited", () => {
  act(() => root.render(<Harness initial="AR" key="saved" />));
  expect(input().value).toBe("Argentina");
  type("Argentin");
  expect(onChange).toHaveBeenLastCalledWith("");
  expect(input().value).toBe("Argentin");
});
