import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripperProfileViewFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperProfileExpertiseStrip } from "@/components/app/tripper-profile/TripperProfileExpertiseStrip";
import { TripperProfileHero } from "@/components/app/tripper-profile/TripperProfileHero";
import { TripperProfileMobileCta } from "@/components/app/tripper-profile/TripperProfileMobileCta";
import { TripperProfileSubnav } from "@/components/app/tripper-profile/TripperProfileSubnav";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

function parse(html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
}

describe("first section of the public profile", () => {
  it("has no icons in the hero button and link", () => {
    const copy = es.tripperPublicProfile;
    const root = parse(
      renderToStaticMarkup(
        <TripperProfileHero copy={copy.hero} identity={tripperProfileViewFixture("es").identity} locale="es" />,
      ),
    );
    const links = [...root.querySelectorAll("a")];

    expect(links.map((link) => link.textContent)).toEqual([copy.hero.cta, copy.hero.aboutLink]);
    expect(root.querySelectorAll("a svg")).toHaveLength(0);
  });

  it("shows only the archetype over the cover, in two lines", () => {
    const copy = es.tripperPublicProfile;
    const identity = { ...tripperProfileViewFixture("es").identity, archetype: "Explorador de sabores" };
    const cover = (archetype: string) =>
      parse(renderToStaticMarkup(<TripperProfileHero copy={copy.hero} identity={{ ...identity, archetype }} locale="es" />))
        .querySelector("[data-slot=cover]")?.textContent;

    expect(cover("Explorador de sabores")).toBe("Explorador\nde sabores");
    expect(cover("Trotamundos")).toBe("Trotamundos");
    expect(cover("")).toBe("");
  });

  it("has no icons in the top bar and mobile buttons", () => {
    const copy = es.tripperPublicProfile;
    const bars = [
      <TripperProfileSubnav copy={copy.subnav} firstName="Nico" key="top" />,
      <TripperProfileMobileCta copy={copy.mobileCta} firstName="Nico" key="mobile" />,
    ];

    expect(parse(renderToStaticMarkup(<>{bars}</>)).querySelectorAll("a svg")).toHaveLength(0);
  });

  it.each([
    ["es", es.tripperPublicProfile.strip, "La mirada de Nico. La logística y el respaldo de Randomtrip."],
    ["en", en.tripperPublicProfile.strip, "Nico's perspective. Randomtrip's logistics and support."],
  ])("shows formats, support and map as titled items (%s)", (_locale, copy, promise) => {
    const root = parse(
      renderToStaticMarkup(<TripperProfileExpertiseStrip copy={copy} firstName="Nico" typeLabels={["Solo", "En pareja"]} />),
    );

    expect(root.textContent).toContain(`${copy.label}Solo · En pareja`);
    expect([...root.querySelectorAll("h2")].map((title) => title.textContent)).toEqual([copy.promiseTitle, copy.atlasLink]);
    expect(root.textContent).toContain(promise);
    expect(root.querySelector('a[href="#recorrido"]')?.textContent).toBe(`${copy.atlasLink}${copy.atlasText}`);
  });
});
