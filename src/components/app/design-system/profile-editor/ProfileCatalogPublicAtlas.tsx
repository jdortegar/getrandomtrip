"use client";

import { useState } from "react";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileAtlasList } from "@/components/app/tripper-profile/TripperProfileAtlasList";
import { TripperProfileSegmented } from "@/components/app/tripper-profile/TripperProfileSegmented";
import {
  tripperProfileViewFixture,
  tripperProfileStoriesFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";
import { atlasPlaces } from "@/lib/tripper-profile/atlas";

const PANEL_CLASS = "overflow-hidden bg-ground px-0 pb-0";

export function ProfileCatalogPublicAtlas({ catalog, locale, publicCopy }: ProfileCatalogExampleProps) {
  const [places] = useState(() => tripperProfileViewFixture(locale).places);
  const [stories] = useState(() => tripperProfileStoriesFixture(locale));
  const [view, setView] = useState<"map" | "list">("map");

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className={PANEL_CLASS} title={catalog.panels.publicAtlas}>
        <TripperProfileAtlas copy={publicCopy.atlas} firstName="Nico" locale={locale} places={places} stories={stories} />
      </GalleryPanel>
      <GalleryPanel className="bg-ground" title={catalog.panels.publicAtlasList}>
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-gray-200">
          <TripperProfileAtlasList
            copy={publicCopy.atlas}
            locale={locale}
            places={atlasPlaces(places, stories)}
            selectedCountry={null}
          />
        </div>
      </GalleryPanel>
      <GalleryPanel className="bg-secondary/25" title={catalog.panels.publicSegmented}>
        <TripperProfileSegmented
          label={publicCopy.atlas.views.map}
          onChange={setView}
          options={[
            { label: publicCopy.atlas.views.map, value: "map" },
            { label: publicCopy.atlas.views.list, value: "list" },
          ]}
          value={view}
        />
      </GalleryPanel>
      <UsageExample
        code={`<TripperProfileAtlas copy={copy.atlas} firstName={firstName} locale={locale} places={view.places} stories={stories} />`}
        label={catalog.panels.publicAtlas}
      />
    </div>
  );
}
