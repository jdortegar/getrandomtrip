import { describe, expect, it } from "vitest";
import { applyProfileTranslation, collectProfileTexts } from "@/lib/tripper-profile/translation";
import { completeContent } from "./fixture";

describe("profile translation", () => {
  it("collects the written texts that have no translation yet", () => {
    const content = completeContent();
    content.bio.title.en = "Already mine";
    const texts = collectProfileTexts(content, "missing").map(({ path }) => path);
    expect(texts).toEqual(["headline", "bio.body", "affinities.1.label"]);
  });

  it("collects every written text to translate again", () => {
    const content = completeContent();
    content.bio.title.en = "Already mine";
    expect(collectProfileTexts(content, "all").map(({ path }) => path)).toContain("bio.title");
  });

  it("collects titles and captions", () => {
    const content = completeContent();
    content.mediaItems = [
      { id: "m1", isVisible: true, posterUrl: "", provider: "youtube", title: { en: "", es: "Pausa" }, url: "" },
    ];
    content.gallery = [{ caption: { en: "", es: "Tarde" }, id: "g1", kind: "photo", url: "x" }];
    const paths = collectProfileTexts(content, "missing").map(({ path }) => path);
    expect(paths).toContain("mediaItems.m1.title");
    expect(paths).toContain("gallery.g1.caption");
  });

  it("fills the other language and leaves the original alone", () => {
    const content = completeContent();
    const texts = collectProfileTexts(content, "missing");
    const next = applyProfileTranslation(content, texts, texts.map(({ source }) => `EN ${source}`));
    expect(next.headline).toEqual({
      en: `EN ${content.headline.es}`,
      es: content.headline.es,
    });
    expect(content.headline.en).toBe("");
  });

  it("does not overwrite what the Tripper changed while it was translating", () => {
    const content = completeContent();
    const texts = collectProfileTexts(content, "missing");
    const edited = structuredClone(content);
    edited.headline.es = "Otra frase, escrita mientras tanto.";
    edited.bio.body.en = "My own version";
    const next = applyProfileTranslation(edited, texts, texts.map(() => "machine"));
    expect(next.headline.en).toBe("");
    expect(next.bio.body.en).toBe("My own version");
  });
});
