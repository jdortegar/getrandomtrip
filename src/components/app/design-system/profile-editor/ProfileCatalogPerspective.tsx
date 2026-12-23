"use client";

import { PerspectiveStep } from "@/components/app/dashboard/tripper/profile-editor/steps/PerspectiveStep";
import type { ProfileCatalogExampleProps } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { useCatalogProfile } from "@/components/app/design-system/profile-editor/useCatalogProfile";
import { UsageExample } from "@/components/app/design-system/UsageExample";

export function ProfileCatalogPerspective({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const step = useCatalogProfile(copy, locale);

  return (
    <>
      <GalleryPanel className="bg-ground" title={catalog.panels.stepPerspective}>
        <div className="max-w-3xl">
          <PerspectiveStep {...step} />
        </div>
      </GalleryPanel>
      <UsageExample
        code={`<PerspectiveStep content={content} copy={copy} locale={locale} onChange={update} onFile={intakeFile} textLocale={textLocale} />`}
        label={catalog.panels.stepPerspective}
      />
    </>
  );
}
