"use client";

import { TravelerTypesStep } from "@/components/app/dashboard/tripper/profile-editor/steps/TravelerTypesStep";
import type { ProfileCatalogExampleProps } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { useCatalogProfile } from "@/components/app/design-system/profile-editor/useCatalogProfile";
import { UsageExample } from "@/components/app/design-system/UsageExample";

export function ProfileCatalogTravelerTypes({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const step = useCatalogProfile(copy, locale);

  return (
    <>
      <GalleryPanel className="bg-ground" title={catalog.panels.stepTravelerTypes}>
        <div className="max-w-3xl">
          <TravelerTypesStep {...step} />
        </div>
      </GalleryPanel>
      <UsageExample
        code={`<TravelerTypesStep content={content} copy={copy} locale={locale} onChange={update} onFile={intakeFile} textLocale={textLocale} />`}
        label={catalog.panels.stepTravelerTypes}
      />
    </>
  );
}
