"use client";

import { ProfileImagePicker } from "@/components/app/dashboard/tripper/profile-editor/ProfileImagePicker";
import { TRAVELER_TYPE_SLUGS, getTravelerTypeOptions } from "@/lib/data/traveler-types";
import { cn } from "@/lib/utils";
import type { ProfileStepProps, TripperProfileTravelType } from "@/types/tripperProfile";

/** The six travel types, each with its own photo; the ones left out keep theirs. */
export function TravelerTypesStep({ content, copy: editorCopy, locale, onChange, onFile }: ProfileStepProps) {
  const copy = editorCopy.travelerTypes;
  const defaultPhotos = new Map(getTravelerTypeOptions(locale).map(({ img, key }) => [key, img]));

  function patch(type: TripperProfileTravelType["type"], change: Partial<TripperProfileTravelType>) {
    onChange((current) => {
      const stored = current.travelTypes.find((card) => card.type === type);
      const next = { imageUrl: "", isSelected: false, ...stored, ...change, type };
      return {
        ...current,
        travelTypes: stored
          ? current.travelTypes.map((card) => (card === stored ? next : card))
          : [...current.travelTypes, next],
      };
    });
  }

  return (
    <div className="flex flex-col gap-6" data-component="TravelerTypesStep">
      <div className={cn("grid grid-cols-1 gap-5", "min-[480px]:grid-cols-2 2xl:grid-cols-3")}>
        {TRAVELER_TYPE_SLUGS.map((type) => {
          const card = content.travelTypes.find((stored) => stored.type === type);
          const isSelected = card?.isSelected ?? false;
          const { label, product, tagline } = copy.types[type];
          const inputId = `profile-type-${type}`;
          return (
            <section
              aria-label={label}
              className={cn(
                "flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 transition-colors",
                isSelected ? "ring-2 ring-primary" : "ring-gray-200",
              )}
              key={type}
            >
              <ProfileImagePicker
                alt=""
                aspectClassName="aspect-[4/5]"
                changeLabel={copy.image.change}
                id={`${inputId}-image`}
                onSelect={async (file) => {
                  const url = await onFile(file, "image");
                  if (url) patch(type, { imageUrl: url });
                }}
                uploadingLabel={editorCopy.common.uploading}
                uploadLabel={copy.image.change}
                value={card?.imageUrl || (defaultPhotos.get(type) ?? "")}
              />
              <label className="flex min-h-11 cursor-pointer items-start gap-3" htmlFor={inputId}>
                <input
                  checked={isSelected}
                  className="mt-1 h-5 w-5 shrink-0 accent-primary"
                  id={inputId}
                  onChange={(e) => patch(type, { isSelected: e.target.checked })}
                  type="checkbox"
                />
                <span>
                  <span className="block font-barlow-condensed text-xl font-bold uppercase leading-tight text-ink">
                    {label}
                  </span>
                  <span className="block text-xs text-neutral-500">
                    {product} · {tagline}
                  </span>
                </span>
              </label>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-neutral-500">{copy.image.hint}</p>
    </div>
  );
}
