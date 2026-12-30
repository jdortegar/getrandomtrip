"use client";

import { ProfileEditorAside } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorAside";
import { PanelCard } from "@/components/common/PanelCard";
import { ProfileEditorFooterNav } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorFooterNav";
import { ProfileEditorStepHeader } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorStepHeader";
import type { ProfileCatalogExampleProps } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";
import { TRIPPER_PROFILE_STEPS } from "@/lib/tripper-profile/progress";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";

const FOOTER_CASES = [
  { index: 0, panel: "footerFirst" },
  { index: 2, panel: "footerMiddle" },
  { index: TRIPPER_PROFILE_STEPS.length - 1, panel: "footerLast" },
] as const;

function noop() {}

function nextStepTitle(copy: TripperProfileEditorDict, index: number): string | null {
  const next = TRIPPER_PROFILE_STEPS[index + 1];
  return next ? copy.nav.steps[next.id].title : null;
}

export function ProfileCatalogStructure({ catalog, copy }: ProfileCatalogExampleProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className={cn("grid grid-cols-1 gap-6", "lg:grid-cols-2")}>
        <GalleryPanel className="min-w-0 bg-ground" title={catalog.panels.stepHeader}>
          <ProfileEditorStepHeader
            eyebrow={copy.identity.eyebrow}
            lead={copy.identity.lead}
            title={copy.identity.title}
          />
        </GalleryPanel>
        <GalleryPanel className="min-w-0 bg-ground" title={catalog.panels.card}>
          <PanelCard meta={copy.common.requiredHint}>
            <p className="text-sm text-neutral-600">{catalog.sampleCardBody}</p>
          </PanelCard>
        </GalleryPanel>
        <GalleryPanel className="min-w-0 bg-ground" title={catalog.panels.aside}>
          <div className="max-w-[260px]">
            <ProfileEditorAside activeStep="media" copy={copy.aside} />
          </div>
        </GalleryPanel>
      </div>
      {FOOTER_CASES.map(({ index, panel }) => (
        <GalleryPanel className="bg-ground" key={panel} title={catalog.panels[panel]}>
          <ProfileEditorFooterNav
            copy={copy.footer}
            nextStep={nextStepTitle(copy, index)}
            onNext={noop}
            onPrevious={noop}
            stepIndex={index}
            totalSteps={TRIPPER_PROFILE_STEPS.length}
          />
        </GalleryPanel>
      ))}
      <UsageExample
        code={`<ProfileEditorStepHeader eyebrow={copy.identity.eyebrow} lead={copy.identity.lead} title={copy.identity.title} />
<PanelCard meta={copy.common.requiredHint}>…</PanelCard>
<ProfileEditorFooterNav copy={copy.footer} nextStep={nextTitle} onNext={next} onPrevious={back} stepIndex={0} totalSteps={6} />`}
        label={catalog.panels.card}
      />
    </div>
  );
}
