"use client";

import { IdentityStep } from "@/components/app/dashboard/tripper/profile-editor/steps/IdentityStep";
import type { ProfileCatalogExampleProps } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { useCatalogProfile } from "@/components/app/design-system/profile-editor/useCatalogProfile";
import { UsageExample } from "@/components/app/design-system/UsageExample";

export function ProfileCatalogIdentity({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const step = useCatalogProfile(copy, locale);

  return (
    <>
      <GalleryPanel className="bg-ground" title={catalog.panels.stepIdentity}>
        <div className="max-w-3xl">
          <IdentityStep {...step} onSlugSave={async (slug) => slug} slug="nico-aranda" />
        </div>
      </GalleryPanel>
      <UsageExample
        code={`<IdentityStep content={content} copy={copy} locale={locale} onChange={update} onFile={intakeFile} onSlugSave={saveSlug} slug={slug} textLocale={textLocale} />`}
        label={catalog.panels.stepIdentity}
      />
    </>
  );
}
