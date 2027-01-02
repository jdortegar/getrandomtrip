"use client";

import { AtlasPlaceList } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasPlaceList";
import { AtlasStep } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasStep";
import type { ProfileCatalogExampleProps } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { useCatalogProfile } from "@/components/app/design-system/profile-editor/useCatalogProfile";
import { UsageExample } from "@/components/app/design-system/UsageExample";

function noop() {}

export function ProfileCatalogAtlas({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const step = useCatalogProfile(copy, locale);

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className="bg-ground" title={catalog.panels.stepAtlas}>
        <div className="max-w-3xl">
          <AtlasStep {...step} />
        </div>
      </GalleryPanel>
      <GalleryPanel title={catalog.panels.placeListEmpty}>
        <AtlasPlaceList commonCopy={copy.common} copy={copy.atlas} locale={locale} onEdit={noop} onRemove={noop} onRemoveCountry={noop} places={[]} />
      </GalleryPanel>
      <UsageExample
        code={`<AtlasStep content={content} copy={copy} locale={locale} onChange={update} onFile={intakeFile} textLocale={textLocale} />
<AtlasPlaceList commonCopy={copy.common} copy={copy.atlas} locale={locale} onEdit={editPlace} onRemove={removePlace} onRemoveCountry={removeCountry} places={places} />`}
        label={catalog.panels.stepAtlas}
      />
    </div>
  );
}
