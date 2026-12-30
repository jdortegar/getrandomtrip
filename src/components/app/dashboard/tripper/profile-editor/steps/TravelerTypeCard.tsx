"use client";

import Img from "@/components/common/Img";
import { ProfileFileButton } from "@/components/app/dashboard/tripper/profile-editor/ProfileFileButton";
import { TRIPPER_PROFILE_IMAGE_MIME_TYPES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileTravelType } from "@/types/tripperProfile";

interface TravelerTypeCardProps {
  copy: TripperProfileEditorDict["travelerTypes"];
  imageUrl: string;
  isSelected: boolean;
  onImageSelect: (file: File) => Promise<void>;
  onSelectedChange: (isSelected: boolean) => void;
  type: TripperProfileTravelType["type"];
  uploadingLabel: string;
}

/** One travel type as a row: its photo on the left, its fields on the right. */
export function TravelerTypeCard({
  copy,
  imageUrl,
  isSelected,
  onImageSelect,
  onSelectedChange,
  type,
  uploadingLabel,
}: TravelerTypeCardProps) {
  const { label, product, tagline } = copy.types[type];
  const id = `profile-type-${type}`;

  return (
    <section
      aria-label={label}
      className={cn(
        "grid grid-cols-[104px_minmax(0,1fr)] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-200",
        "sm:grid-cols-[140px_minmax(0,1fr)]",
      )}
      data-component="TravelerTypeCard"
    >
      <div className={cn("relative min-h-52 bg-gray-200 transition-opacity", !isSelected && "opacity-60")}>
        {imageUrl ? (
          <Img
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            sizes="140px"
            src={imageUrl}
            unoptimized={isLocalUrl(imageUrl)}
          />
        ) : null}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent to-black/70" />
        <span
          aria-hidden
          className={cn(
            "absolute inset-x-3 bottom-4 font-barlow-condensed text-2xl font-bold uppercase leading-none text-white",
            "sm:text-3xl",
          )}
        >
          {label}
        </span>
      </div>
      <div className={cn("flex flex-col items-start gap-2 p-4", "sm:p-6")}>
        <label className="flex min-h-11 cursor-pointer items-start gap-3" htmlFor={id}>
          <input
            checked={isSelected}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            id={id}
            onChange={(e) => onSelectedChange(e.target.checked)}
            type="checkbox"
          />
          <span>
            <span className="block font-barlow-condensed text-[26px] font-bold uppercase leading-none text-ink">
              {label}
            </span>
            <span className="mt-1.5 block text-xs uppercase tracking-wider text-neutral-500">
              {product} · {tagline}
            </span>
          </span>
        </label>
        <ProfileFileButton
          accept={TRIPPER_PROFILE_IMAGE_MIME_TYPES}
          describedBy={`${id}-image-hint`}
          id={`${id}-image`}
          label={copy.image.change}
          onSelect={onImageSelect}
          uploadingLabel={uploadingLabel}
          variant="link"
        />
        <p className="text-xs text-neutral-500" id={`${id}-image-hint`}>
          {copy.image.hint}
        </p>
      </div>
    </section>
  );
}
