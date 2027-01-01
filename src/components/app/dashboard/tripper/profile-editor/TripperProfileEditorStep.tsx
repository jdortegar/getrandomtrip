"use client";

import { AtlasStep } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasStep";
import { IdentityStep } from "@/components/app/dashboard/tripper/profile-editor/steps/IdentityStep";
import { MediaStep } from "@/components/app/dashboard/tripper/profile-editor/steps/MediaStep";
import { PerspectiveStep } from "@/components/app/dashboard/tripper/profile-editor/steps/PerspectiveStep";
import { StoriesStep } from "@/components/app/dashboard/tripper/profile-editor/steps/StoriesStep";
import { TravelerTypesStep } from "@/components/app/dashboard/tripper/profile-editor/steps/TravelerTypesStep";
import type { TripperProfileStepId, TripperProfileStoryOption } from "@/types/tripper";
import type { ProfileStepProps } from "@/types/tripperProfile";

interface TripperProfileEditorStepProps extends ProfileStepProps {
  blogHref?: string;
  onPreview: () => void;
  onSlugInput?: (value: string) => void;
  onSlugSave: (slug: string) => Promise<string>;
  slug: string;
  typedSlug?: string;
  step: TripperProfileStepId;
  stories: TripperProfileStoryOption[];
}

/** The step being edited. */
export function TripperProfileEditorStep({
  blogHref,
  onPreview,
  onSlugInput,
  onSlugSave,
  slug,
  typedSlug,
  step,
  stories,
  ...props
}: TripperProfileEditorStepProps) {
  switch (step) {
    case "identity":
      return <IdentityStep {...props} onSlugInput={onSlugInput} onSlugSave={onSlugSave} slug={slug} typedSlug={typedSlug} />;
    case "travelerTypes":
      return <TravelerTypesStep {...props} />;
    case "perspective":
      return <PerspectiveStep {...props} />;
    case "atlas":
      return <AtlasStep {...props} />;
    case "media":
      return <MediaStep {...props} />;
    case "stories":
      return (
        <StoriesStep
          blogHref={blogHref}
          content={props.content}
          copy={props.copy}
          onChange={props.onChange}
          onPreview={onPreview}
          stories={stories}
        />
      );
  }
}
