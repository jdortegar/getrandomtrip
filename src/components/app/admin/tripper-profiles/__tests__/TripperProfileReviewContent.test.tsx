import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { completeContent, image, video } from "@/lib/tripper-profile/__tests__/fixture";
import type { TripperProfileContent } from "@/types/tripperProfile";
import { TripperProfileReviewContent } from "../TripperProfileReviewContent";

const copy = en.tripperProfileReview;

function render(content: TripperProfileContent): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <TripperProfileReviewContent
      affinityLabels={en.tripperProfileEditor.perspective.affinityOptions}
      content={content}
      copy={copy}
      locale="en"
    />,
  );
  return container;
}

describe("TripperProfileReviewContent", () => {
  it("shows everything the Tripper submitted, in both languages", () => {
    const content = completeContent();
    content.headline.en = "I believe in back roads.";
    content.mediaItems = [
      { id: "m", isVisible: false, posterUrl: "", provider: "youtube", title: { en: "", es: "Una pausa" }, url: "https://youtu.be/LXb3EKWsInQ" },
      { id: "u", isVisible: true, posterUrl: "", provider: "upload", title: { en: "", es: "Ruta" }, url: video("g2") },
    ];
    content.places = [{ city: "Oaxaca", coordinates: null, countryCode: "MX", id: "p", isLocalExpert: true }];
    content.websiteUrl = "https://ana.example";
    const container = render(content);
    const text = container.textContent ?? "";
    for (const expected of [
      "Creo en los caminos secundarios.", "I believe in back roads.", content.bio.body.es, content.bio.title.es,
      copy.archetypes.flavorExplorer, "Local tables", "Mirada propia", "Mendoza, Argentina", "Oaxaca, Mexico", copy.localExpert,
      "Una pausa", "Ruta", copy.hidden, "PAWS",
    ]) {
      expect(text).toContain(expected);
    }
    expect(container.querySelector("video")?.getAttribute("src")).toBe(video("g2"));
    expect(container.querySelector('a[href="https://ana.example"]')?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("leaves out stored gallery photos, which no page shows", () => {
    const content = completeContent();
    content.gallery = [{ caption: { en: "", es: "Mercado" }, id: "g1", kind: "photo", url: image("g1") }];
    expect(render(content).textContent).not.toContain("Mercado");
  });

  it("says when a text has no translation", () => {
    expect(render(completeContent()).textContent).toContain(copy.missingTranslation);
  });
});
