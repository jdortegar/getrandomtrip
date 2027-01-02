"use client";

import { useState } from "react";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import {
  tripperProfileViewFixture,
  tripperProfileStoriesFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";

const PANEL_CLASS = "overflow-hidden bg-ground px-0 pb-0";

export function ProfileCatalogPublicAtlas({ catalog, locale, publicCopy }: ProfileCatalogExampleProps) {
  const [places] = useState(() => tripperProfileViewFixture(locale).places);
  const [stories] = useState(() => tripperProfileStoriesFixture(locale));

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicAtlas}>
        <TripperProfileAtlas copy={publicCopy.atlas} casualName="Nico" locale={locale} places={places} stories={stories} />
      </GalleryPanel>
      <UsageExample
        code={`<TripperProfileAtlas copy={copy.atlas} casualName={casualName} locale={locale} places={view.places} stories={stories} />`}
        label={catalog.panels.publicAtlas}
      />
    </div>
  );
}
