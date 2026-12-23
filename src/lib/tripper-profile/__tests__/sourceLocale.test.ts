import { describe, expect, it } from "vitest";
import { completeContent } from "@/lib/tripper-profile/__tests__/fixture";
import { changeSourceLocale } from "@/lib/tripper-profile/translation";

describe("changeSourceLocale", () => {
  it("moves a text that only exists in the other language, and can move it back", () => {
    const content = completeContent();
    const moved = changeSourceLocale(content, "en");
    expect(moved.sourceLocale).toBe("en");
    expect(moved.headline).toEqual({ en: content.headline.es, es: "" });
    expect(moved.affinities[1]).toEqual({ kind: "custom", label: { en: "Mirada propia", es: "" } });
    expect(changeSourceLocale(moved, "es")).toEqual(content);
  });

  it("keeps both languages where both are written", () => {
    const content = completeContent();
    content.headline = { en: "I believe in back roads.", es: "Creo en los caminos secundarios." };
    expect(changeSourceLocale(content, "en").headline).toEqual(content.headline);
  });
});
