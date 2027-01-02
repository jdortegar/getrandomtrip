// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";

let harness: DomHarness;

const svg = () => harness.container.querySelector<SVGSVGElement>('svg[role="group"]')!;
const camera = () => svg().querySelector("g")!.getAttribute("transform");

function wheel(init: WheelEventInit) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -10, ...init });
  // happy-dom drops the modifier keys from the init.
  Object.defineProperty(event, "ctrlKey", { value: init.ctrlKey ?? false });
  act(() => void svg().dispatchEvent(event));
  return event;
}

function drag(pointerType: string, clientX: number, clientY: number) {
  const send = (type: string, x: number, y: number) =>
    act(() => void svg().dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, isPrimary: true, pointerType })));
  send("pointerdown", 0, 0);
  send("pointermove", clientX, clientY);
  send("pointerup", clientX, clientY);
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  harness = createDomHarness();
  harness.render(
    <TripperProfileAtlas
      copy={es.tripperPublicProfile.atlas}
      casualName="Ana"
      locale="es"
      places={[{ city: "Oaxaca", countryCode: "MX", id: "1", isLocalExpert: false }]}
      stories={[]}
    />,
  );
  svg().setPointerCapture = vi.fn();
});
afterEach(() => {
  harness.unmount();
  vi.unstubAllGlobals();
});

describe("atlas map movement", () => {
  it("moves by dragging right away, with no button to turn it on", () => {
    expect(harness.container.textContent).not.toContain("movimiento");
    drag("mouse", 40, 30);
    expect(camera()).toContain("translate(-460 -220)");
  });

  it("keeps the map in sight however far it is dragged", () => {
    drag("mouse", 9000, 9000);
    expect(camera()).toContain("translate(0 0)");
  });

  it("ignores the vertical part of a finger swipe over the whole map", () => {
    drag("touch", 40, 30);
    expect(camera()).toContain("translate(-460 -250)");
  });

  it("leaves the plain wheel to the page and zooms with pinch or ctrl + wheel", () => {
    const before = camera();
    expect(wheel({}).defaultPrevented).toBe(false);
    expect(camera()).toBe(before);
    expect(wheel({ ctrlKey: true }).defaultPrevented).toBe(true);
    expect(camera()).not.toBe(before);
  });

  it("lets a finger scroll the page past the whole map, and pans freely once zoomed in", () => {
    expect(svg().getAttribute("class")).toContain("touch-pan-y");
    harness.click(harness.container.querySelector(`[aria-label="${es.tripperPublicProfile.atlas.zoomIn}"]`)!);
    expect(svg().getAttribute("class")).toContain("touch-none");
  });
});
