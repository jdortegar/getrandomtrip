"use client";

import { ChevronDown } from "lucide-react";
import { AffinityPicker } from "@/components/app/dashboard/tripper/profile-editor/steps/AffinityPicker";
import { PanelCard } from "@/components/common/PanelCard";
import { TextAreaInput } from "@/components/ui/TextAreaInput";
import {
  TRIPPER_PROFILE_BIO_MIN_LENGTH,
  TRIPPER_PROFILE_TEXT_LIMITS,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { localizedInput, setText } from "@/lib/tripper-profile/edit";
import type { ProfileStepProps, TripperProfileContent } from "@/types/tripperProfile";

const LIMITS = TRIPPER_PROFILE_TEXT_LIMITS;

export function PerspectiveStep({ content, copy: editorCopy, onChange, textLocale }: ProfileStepProps) {
  const { bio, sourceLocale } = content;
  const { common, perspective: copy } = editorCopy;

  const field = (key: keyof TripperProfileContent["bio"]) => ({
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const { value } = e.target;
      onChange((current) => ({
        ...current,
        bio: { ...current.bio, [key]: setText(current.bio[key], textLocale, value) },
      }));
    },
    ...localizedInput(bio[key], textLocale, sourceLocale),
  });

  return (
    <div className="flex flex-col gap-6" data-component="PerspectiveStep">
      <PanelCard className="gap-5" meta={common.requiredHint}>
        <TextAreaInput
          className="min-h-24"
          hint={copy.bioTitle.hint}
          id="profile-bio-title"
          label={copy.bioTitle.label}
          maxLength={LIMITS.bioTitle}
          {...field("title")}
          size="sm"
        />
        <TextAreaInput
          className="min-h-24"
          hint={copy.bioLead.hint}
          id="profile-bio-lead"
          label={copy.bioLead.label}
          maxLength={LIMITS.bioLead}
          {...field("lead")}
          size="sm"
        />
        <TextAreaInput
          className="min-h-40"
          hint={interpolateTemplate(copy.bioBody.hint, { min: String(TRIPPER_PROFILE_BIO_MIN_LENGTH) })}
          id="profile-bio-body"
          label={copy.bioBody.label}
          maxLength={LIMITS.bioBody}
          {...field("body")}
          size="sm"
        />
        <details className="group rounded-xl border border-gray-200" open={bio.more[sourceLocale] ? true : undefined}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
            {copy.bioMore.toggle}
            <ChevronDown aria-hidden className="h-5 w-5 text-primary transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-3 px-4 pb-4 pt-2">
            <TextAreaInput
              className="min-h-28"
              hint={copy.bioMore.hint}
              id="profile-bio-more"
              label={copy.bioMore.label}
              maxLength={LIMITS.bioMore}
              {...field("more")}
              size="sm"
            />
            <p className="text-xs text-neutral-500">{copy.bioMore.note}</p>
          </div>
        </details>
      </PanelCard>

      <PanelCard meta={copy.affinities.meta}>
        <AffinityPicker content={content} copy={editorCopy} onChange={onChange} textLocale={textLocale} />
      </PanelCard>
    </div>
  );
}
