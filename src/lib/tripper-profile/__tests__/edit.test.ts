import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { dragFocus, keyFocus } from "@/lib/tripper-profile/crop";
import { addTypedAffinity, toggleListedAffinity } from "@/lib/tripper-profile/edit";
import type { TripperProfileAffinityChoice } from "@/types/tripperProfile";

const NAMES = {
  en: en.tripperProfileEditor.perspective.affinityOptions,
  es: es.tripperProfileEditor.perspective.affinityOptions,
};
const two: TripperProfileAffinityChoice[] = [
  { key: "backRoads", kind: "listed" },
  { kind: "custom", label: { en: "", es: "Cine de barrio" } },
];
const add = (chosen: TripperProfileAffinityChoice[], typed: string) =>
  addTypedAffinity(chosen, typed, "es", NAMES);

describe("affinities", () => {
  it("adds one written by the Tripper, in the language they write in", () => {
    expect(add([], "  Trenes   nocturnos ")).toEqual({
      affinities: [{ kind: "custom", label: { en: "", es: "Trenes nocturnos" } }],
      ok: true,
    });
  });

  it("recognizes one from the list, in either language and without accents", () => {
    const result = { affinities: [{ key: "travelPhotography", kind: "listed" }], ok: true };
    expect(add([], "fotografia de viajes")).toEqual(result);
    expect(add([], "Travel photography")).toEqual(result);
  });

  it("refuses an empty one, a repeated one and a fourth", () => {
    expect(add(two, " ")).toEqual({ ok: false, reason: "empty" });
    expect(add(two, "cine de BARRIO")).toEqual({ ok: false, reason: "duplicate" });
    expect(add(two, "Caminos secundarios")).toEqual({ ok: false, reason: "duplicate" });
    const three = toggleListedAffinity(two, "seaCoast")!;
    expect(add(three, "Otra")).toEqual({ ok: false, reason: "full" });
    expect(toggleListedAffinity(three, "cityLife")).toBeNull();
    expect(toggleListedAffinity(three, "backRoads")).toHaveLength(2);
  });
});

describe("framing", () => {
  const frame = { height: 100, width: 100 };
  const wide = { height: 100, width: 300 };

  it("follows the pointer on the axis that is cut off and ignores the other", () => {
    expect(dragFocus({ x: 50, y: 50 }, { x: 40, y: 40 }, frame, wide)).toEqual({ x: 30, y: 50 });
  });

  it("stops at the edge of the photo", () => {
    expect(dragFocus({ x: 50, y: 50 }, { x: 900, y: 0 }, frame, wide).x).toBe(0);
    expect(dragFocus({ x: 50, y: 50 }, { x: -900, y: 0 }, frame, wide).x).toBe(100);
  });

  it("moves with the arrow keys only", () => {
    expect(keyFocus({ x: 50, y: 50 }, "ArrowLeft")).toEqual({ x: 55, y: 50 });
    expect(keyFocus({ x: 50, y: 2 }, "ArrowDown")).toEqual({ x: 50, y: 0 });
    expect(keyFocus({ x: 50, y: 50 }, "Enter")).toBeNull();
  });
});
