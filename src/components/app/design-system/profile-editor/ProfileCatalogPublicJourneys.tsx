"use client";

import { useState } from "react";
import { TripperProfileAbout } from "@/components/app/tripper-profile/TripperProfileAbout";
import { TripperProfileJourneyCards } from "@/components/app/tripper-profile/TripperProfileJourneyCards";
import {
  tripperProfileViewFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";

const PANEL_CLASS = "overflow-hidden bg-ground px-0 pb-0";
const HREFS = { couple: "#", family: "#", group: "#", honeymoon: "#", paws: "#", solo: "#" };

export function ProfileCatalogPublicJourneys({ catalog, copy, locale, publicCopy }: ProfileCatalogExampleProps) {
  const [view] = useState(() => tripperProfileViewFixture(locale));

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicJourneysAll}>
        <TripperProfileJourneyCards
          cards={view.travelTypes}
          copy={publicCopy.journeys}
          hrefs={HREFS}
          name={view.identity.name}
          portrait={view.identity.portrait}
          casualName={view.identity.casualName}
          typeCopy={copy.travelerTypes.types}
        />
      </GalleryPanel>
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicJourneysTwo}>
        <TripperProfileJourneyCards
          cards={view.travelTypes.slice(0, 2)}
          copy={publicCopy.journeys}
          hrefs={HREFS}
          name={view.identity.name}
          portrait={view.identity.portrait}
          ratings={{ couple: "4.8", solo: "4.7" }}
          casualName={view.identity.casualName}
          typeCopy={copy.travelerTypes.types}
        />
      </GalleryPanel>
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicAbout}>
        <TripperProfileAbout
          bio={view.bio}
          copy={publicCopy.about}
          name={view.identity.name}
          portrait={view.identity.portrait}
        />
      </GalleryPanel>
      <UsageExample
        code={`<TripperProfileJourneyCards cards={view.travelTypes} copy={copy.journeys} hrefs={journeyHrefs} name={name} portrait={view.identity.portrait} ratings={ratings} casualName={view.identity.casualName} typeCopy={editorCopy.travelerTypes.types} />
<TripperProfileAbout bio={view.bio} copy={copy.about} name={name} portrait={view.identity.portrait} />`}
        label={catalog.panels.publicJourneysAll}
      />
    </div>
  );
}
