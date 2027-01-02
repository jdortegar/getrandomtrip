"use client";

import { useState } from "react";
import { TripperProfileExpertiseStrip } from "@/components/app/tripper-profile/TripperProfileExpertiseStrip";
import { TripperProfileMobileCta } from "@/components/app/tripper-profile/TripperProfileMobileCta";
import { TripperProfileHero } from "@/components/app/tripper-profile/TripperProfileHero";
import { TripperProfileSubnav } from "@/components/app/tripper-profile/TripperProfileSubnav";
import {
  tripperProfileViewFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";

const PANEL_CLASS = "overflow-hidden bg-ground px-0 pb-0";

export function ProfileCatalogPublicHero({ catalog, copy, locale, publicCopy }: ProfileCatalogExampleProps) {
  const [view] = useState(() => tripperProfileViewFixture(locale));
  const minimal = { ...view.identity, archetype: "", portrait: { url: "", x: 50, y: 50 } };

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicSubnav}>
        <div className="relative [&_[data-component=TripperProfileSubnav]]:static">
          <TripperProfileSubnav copy={publicCopy.subnav} shortName="Nico" />
        </div>
      </GalleryPanel>
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicHeroFull}>
        <TripperProfileHero collectionNumber="014" copy={publicCopy.hero} identity={view.identity} locale={locale} />
      </GalleryPanel>
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicHeroMinimal}>
        <TripperProfileHero copy={publicCopy.hero} identity={minimal} locale={locale} />
      </GalleryPanel>
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicStrip}>
        <TripperProfileExpertiseStrip
          copy={publicCopy.strip}
          shortName="Nico"
          typeLabels={(["solo", "couple", "group"] as const).map((type) => copy.travelerTypes.types[type].label)}
        />
      </GalleryPanel>
      <GalleryPanel className="bg-ground" title={catalog.panels.publicMobileCta}>
        <div className="mx-auto max-w-[390px] overflow-hidden rounded-xl ring-1 ring-gray-200 [&_[data-component=TripperProfileMobileCta]]:static [&_[data-component=TripperProfileMobileCta]]:flex">
          <TripperProfileMobileCta copy={publicCopy.mobileCta} shortName="Nico" />
        </div>
      </GalleryPanel>
      <UsageExample
        code={`<TripperProfileSubnav copy={copy.subnav} shortName={shortName} />
<TripperProfileHero collectionNumber="014" copy={copy.hero} identity={view.identity} locale={locale} />
<TripperProfileExpertiseStrip copy={copy.strip} shortName={shortName} typeLabels={typeLabels} />`}
        label={catalog.panels.publicHeroFull}
      />
    </div>
  );
}
