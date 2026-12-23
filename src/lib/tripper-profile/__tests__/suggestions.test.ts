import { describe, expect, it } from "vitest";
import {
  suggestAffinities,
  suggestArchetypes,
} from "@/lib/tripper-profile/suggestions";

describe("suggestArchetypes", () => {
  it("suggests nothing before there is a bio", () => {
    expect(suggestArchetypes("  ", "es")).toEqual([]);
  });

  it("puts the theme the bio mentions most first, then the next one", () => {
    const bio = "Me gustan los mercados, la comida y la mesa. A veces llevo la cámara.";
    expect(suggestArchetypes(bio, "es")).toEqual([
      "flavorExplorer",
      "visualChronicler",
      "foodChronicler",
    ]);
  });

  it("reads English bios too", () => {
    expect(suggestArchetypes("I love mountains, forests and wildlife.", "en")).toEqual([
      "natureExplorer",
      "trailWalker",
      "wildlifeObserver",
    ]);
  });

  it("falls back to the general three when no keyword matches", () => {
    expect(suggestArchetypes("Hola, soy Ana.", "es")).toEqual([
      "curiousTraveler",
      "pathExplorer",
      "momentCollector",
    ]);
  });

  it("keeps showing the chosen one when the bio changes", () => {
    const options = suggestArchetypes("Hola, soy Ana.", "es", "peakHunter");
    expect(options).toEqual(["peakHunter", "curiousTraveler", "pathExplorer"]);
  });
});

describe("suggestAffinities", () => {
  it("suggests the themes the text talks about", () => {
    const text = "Disfruto las catas en bodegas y viñedos, y hablar con productores de vino.";
    expect(suggestAffinities(text, "es")[0]).toBe("winesWineries");
  });

  it("reads English text too", () => {
    expect(suggestAffinities("Surfing in the ocean, beaches and islands.", "en")[0]).toBe("seaCoast");
  });

  it("suggests nothing for a text without a theme, and six at most", () => {
    expect(suggestAffinities("Hola, soy Ana.", "es")).toEqual([]);
    const all =
      "bodegas viñedos vinos, playas islas mar, montañas cordilleras bosques, música festivales conciertos, " +
      "yoga meditación spa, museos galerías arte, kayak rafting ríos, senderos caminatas pie, fotografía retratos cámara";
    expect(suggestAffinities(all, "es")).toHaveLength(6);
  });
});
