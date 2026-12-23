import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripperProfileViewFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { TripperProfileAbout } from "@/components/app/tripper-profile/TripperProfileAbout";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const HREFS = { couple: "/c", family: "/f", group: "/g", honeymoon: "/h", paws: "/p", solo: "/s" };

function parse(html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
}

describe("public profile sections", () => {
  it.each([
    ["es", es, ["Acerca de Nico Aranda", "Redes sociales", "Los contenidos de Nico Aranda.", "Países y localidades visitadas"]],
    ["en", en, ["About Nico Aranda", "Social media", "Posts and videos by Nico Aranda.", "Countries and places visited"]],
  ] as const)("uses headings without numbers or unfilled names (%s)", (locale, dict, expected) => {
    const root = parse(
      renderToStaticMarkup(
        <TripperPublicProfile
          copy={dict.tripperPublicProfile}
          editorialStories={[]}
          journeyHrefs={HREFS}
          locale={locale}
          stories={[]}
          typeCopy={dict.tripperProfileEditor.travelerTypes.types}
          view={tripperProfileViewFixture(locale)}
        />,
      ),
    );

    for (const heading of expected) expect(root.textContent).toContain(heading);
    expect(root.textContent).not.toMatch(/0\d \//);
    expect(root.innerHTML).not.toContain("{{");
  });

  it("shows the affinities over the portrait and the bio beside it", () => {
    const view = tripperProfileViewFixture("es");
    const root = parse(
      renderToStaticMarkup(
        <TripperProfileAbout bio={view.bio} copy={es.tripperPublicProfile.about} name="Nico Aranda" portrait={view.identity.portrait} />,
      ),
    );
    const tags = [...root.querySelectorAll("[data-slot=portrait] li")].map((tag) => tag.textContent);

    expect(tags).toEqual(view.bio.affinities);
    expect(root.querySelector("h2")?.textContent).toBe(view.bio.title);
    expect(root.querySelector("[data-slot=portrait]")?.textContent).not.toContain("/");
  });
});
