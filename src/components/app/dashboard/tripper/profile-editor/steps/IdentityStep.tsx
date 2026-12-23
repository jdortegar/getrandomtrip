"use client";

import { useState } from "react";
import { ProfileCountryOptions } from "@/components/app/dashboard/tripper/profile-editor/ProfileCountryOptions";
import { ProfileImageCropModal } from "@/components/app/dashboard/tripper/profile-editor/ProfileImageCropModal";
import { ProfileImagePicker } from "@/components/app/dashboard/tripper/profile-editor/ProfileImagePicker";
import { ProfileSlugField } from "@/components/app/dashboard/tripper/profile-editor/ProfileSlugField";
import { ArchetypePicker } from "@/components/app/dashboard/tripper/profile-editor/steps/ArchetypePicker";
import { PanelCard } from "@/components/common/PanelCard";
import { FormField, FormSelectField } from "@/components/ui/FormField";
import { TextAreaInput } from "@/components/ui/TextAreaInput";
import {
  TRIPPER_PROFILE_IMAGE_SIZES,
  TRIPPER_PROFILE_TEXT_LIMITS,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { localizedInput, setText } from "@/lib/tripper-profile/edit";
import { cn } from "@/lib/utils";
import type { ProfileStepProps, TripperProfileContent } from "@/types/tripperProfile";

interface IdentityStepProps extends ProfileStepProps {
  onSlugInput?: (value: string) => void;
  onSlugSave: (slug: string) => Promise<string>;
  slug: string;
  /** A link typed and not saved yet. */
  typedSlug?: string;
}

const LIMITS = TRIPPER_PROFILE_TEXT_LIMITS;
/** 4:5 beside 9:5 in 4fr/9fr columns gives both photos the same height without cropping. */
const IMAGES = [
  { aspectClassName: "aspect-[4/5]", field: "portrait" },
  { aspectClassName: "aspect-[9/5]", field: "cover" },
] as const;

export function IdentityStep({
  content,
  copy: editorCopy,
  locale,
  onChange,
  onFile,
  onSlugInput,
  onSlugSave,
  slug,
  textLocale,
  typedSlug,
}: IdentityStepProps) {
  const { common, identity: copy } = editorCopy;
  const [framing, setFraming] = useState<(typeof IMAGES)[number] | null>(null);
  const patch = (change: Partial<TripperProfileContent>) => onChange((current) => ({ ...current, ...change }));

  return (
    <div className="flex flex-col gap-6" data-component="IdentityStep">
      <PanelCard className="gap-5" meta={common.requiredHint}>
        <FormField
          autoComplete="name"
          hint={copy.name.hint}
          id="profile-name"
          label={copy.name.label}
          maxLength={LIMITS.name}
          onChange={(e) => patch({ name: e.target.value })}
          showCount
          size="sm"
          value={content.name}
        />
        <div className={cn("grid grid-cols-1 gap-5", "sm:grid-cols-2 sm:gap-4")}>
          <FormSelectField
            id="profile-country"
            label={copy.country.label}
            onChange={(e) => patch({ countryCode: e.target.value })}
            size="sm"
            value={content.countryCode}
          >
            <ProfileCountryOptions
              locale={locale}
              placeholder={copy.country.placeholder}
              selected={content.countryCode}
            />
          </FormSelectField>
          <FormField
            autoComplete="address-level2"
            hint={copy.city.hint}
            id="profile-city"
            label={copy.city.label}
            maxLength={LIMITS.city}
            onChange={(e) => patch({ city: e.target.value })}
            showCount
            size="sm"
            value={content.city}
          />
        </div>
        <ProfileSlugField copy={copy.slug} onInput={onSlugInput} onSave={onSlugSave} savedSlug={slug} typed={typedSlug} />
        <TextAreaInput
          className="min-h-24"
          hint={copy.headline.hint}
          id="profile-headline"
          label={copy.headline.label}
          maxLength={LIMITS.headline}
          onChange={(e) => patch({ headline: setText(content.headline, textLocale, e.target.value) })}
          {...localizedInput(content.headline, textLocale, content.sourceLocale)}
          size="sm"
        />
      </PanelCard>

      <PanelCard meta={common.imageFormats}>
        <p className="text-xs text-neutral-600">{copy.crop.hint}</p>
        <div className={cn("grid grid-cols-1 gap-6", "sm:grid-cols-[4fr_9fr]")}>
          {IMAGES.map((image) => {
            const { aspectClassName, field } = image;
            const size = TRIPPER_PROFILE_IMAGE_SIZES[field];
            const ideal = interpolateTemplate(common.idealSize, {
              height: size.height.toLocaleString(locale, { useGrouping: "always" }),
              width: size.width.toLocaleString(locale, { useGrouping: "always" }),
            });
            return (
              <ProfileImagePicker
                alt=""
                aspectClassName={aspectClassName}
                changeLabel={copy[field].change}
                focus={content[field]}
                frameAction={{ label: copy[field].crop, onOpen: () => setFraming(image) }}
                hint={`${ideal} ${copy[field].hint}`}
                id={`profile-${field}`}
                key={field}
                onSelect={async (file) => {
                  const url = await onFile(file, "image");
                  if (url) patch({ [field]: { url, x: 50, y: 50 } });
                }}
                uploadingLabel={common.uploading}
                uploadLabel={copy[field].upload}
                value={content[field].url}
              />
            );
          })}
        </div>
        <ArchetypePicker
          content={content}
          copy={copy.archetype}
          locale={locale}
          onChange={(archetype) => patch({ archetype })}
        />
      </PanelCard>

      {framing ? (
        <ProfileImageCropModal
          aspectClassName={cn(framing.aspectClassName, framing.field === "portrait" ? "w-[min(100%,48vh)]" : "w-full")}
          copy={copy.crop}
          image={content[framing.field]}
          onApply={(image) => {
            patch({ [framing.field]: image });
            setFraming(null);
          }}
          onClose={() => setFraming(null)}
          title={copy[framing.field].crop}
        />
      ) : null}
    </div>
  );
}
