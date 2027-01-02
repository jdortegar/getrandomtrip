import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripperProfileContentFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { Locale } from "@/lib/i18n/config";
import { PROFILE_TEXTS } from "@/lib/tripper-profile/texts";
import { toProfileView } from "@/lib/tripper-profile/view";
import type { TripperProfileContent } from "@/types/tripperProfile";

const HREFS = { couple: "/c", family: "/f", group: "/g", honeymoon: "/h", paws: "/p", solo: "/s" };

/** The public page of a stored profile; each section by its component name. */
function page(locale: Locale, change: Partial<TripperProfileContent>) {
  const dict = locale === "es" ? es : en;
  const content = { ...tripperProfileContentFixture(locale), name: "Flor y Diego", ...change };
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <TripperPublicProfile
      copy={dict.tripperPublicProfile}
      editorialStories={[{ category: "Ruta", href: "/blog/a", id: "a", imageUrl: "/a.jpg", title: "A" }]}
      journeyHrefs={HREFS}
      locale={locale}
      stories={[]}
      typeCopy={dict.tripperProfileEditor.travelerTypes.types}
      view={toProfileView(content, locale, PROFILE_TEXTS[locale].viewLabels)}
    />,
  );
  return (name: string) => root.querySelector(`[data-component="${name}"]`)!;
}

describe("the brand name on the public page", () => {
  it.each([
    ["es", {
      TripperProfileAtlas: "el recorrido personal de Tramando Viaje.",
      TripperProfileClosing: "Que empiece con Tramando Viaje",
      TripperProfileExpertiseStrip: "La mirada de Tramando Viaje.",
      TripperProfileJourneyCards: "Planifica tu Randomtrip con Tramando Viaje.",
      TripperProfileMobileCta: "con la mirada de Tramando Viaje.",
      TripperProfileStories: "mientras Tramando Viaje prepara",
      TripperProfileSubnav: "Viaja con Tramando Viaje",
    }],
    ["en", {
      TripperProfileAtlas: "Tramando Viaje's personal travels",
      TripperProfileClosing: "Start it with Tramando Viaje",
      TripperProfileExpertiseStrip: "Tramando Viaje's perspective.",
      TripperProfileJourneyCards: "Plan your Randomtrip with Tramando Viaje.",
      TripperProfileMobileCta: "through Tramando Viaje's eyes",
      TripperProfileStories: "while Tramando Viaje prepares",
      TripperProfileSubnav: "Travel with Tramando Viaje",
    }],
  ] as const)("is used whole in every button and text (%s)", (locale, expected) => {
    const section = page(locale, { brandName: "Tramando Viaje" });
    for (const [name, text] of Object.entries(expected)) expect(section(name).textContent, name).toContain(text);
    expect(section("TripperProfileSubnav").textContent).toContain("Tripper / Tramando Viaje");
  });

  it("leaves the public name in the header, the About heading and the author signature", () => {
    const section = page("es", { brandName: "Tramando Viaje" });
    expect(section("TripperProfileHero").querySelector("h1")?.textContent?.replace(/\s+/g, " ")).toMatch(/Flor ?y Diego/);
    expect(section("TripperProfileAbout").textContent).toContain("Acerca de Flor y Diego");
    expect(section("TripperProfileJourneyCards").textContent).toContain("Flor y Diego");
    expect(section("TripperProfileHero").textContent).not.toContain("Tramando");
  });

  it.each([undefined, "", "   "])("uses the first word of the public name without one: %j", (brandName) => {
    const section = page("es", { brandName });
    expect(section("TripperProfileSubnav").textContent).toContain("Viaja con Flor");
    expect(section("TripperProfileSubnav").textContent).not.toContain("Diego");
    expect(section("TripperProfileJourneyCards").textContent).toContain("Planifica tu Randomtrip con Flor.");
  });

  it("adds only the apostrophe in English to a name ending in s", () => {
    const section = page("en", { brandName: "TramandoViajes" });
    expect(section("TripperProfileExpertiseStrip").textContent).toContain("TramandoViajes' perspective.");
    expect(section("TripperProfileMobileCta").textContent).toContain("through TramandoViajes' eyes");
    expect(section("TripperProfileAtlas").textContent).toContain("TramandoViajes' personal travels");
    expect(section("TripperProfileAtlas").innerHTML).toContain("Map of TramandoViajes' travels");
  });
});
