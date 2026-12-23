"use client";

import { TravelerTypeCard } from "@/components/app/dashboard/tripper/profile-editor/steps/TravelerTypeCard";
import { TRAVELER_TYPE_SLUGS, getTravelerTypeOptions } from "@/lib/data/traveler-types";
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
    <div className="flex flex-col gap-5" data-component="TravelerTypesStep">
      {TRAVELER_TYPE_SLUGS.map((type) => {
        const card = content.travelTypes.find((stored) => stored.type === type);
        return (
          <TravelerTypeCard
            copy={copy}
            imageUrl={card?.imageUrl || (defaultPhotos.get(type) ?? "")}
            isSelected={card?.isSelected ?? false}
            key={type}
            onImageSelect={async (file) => {
              const url = await onFile(file, "image");
              if (url) patch(type, { imageUrl: url });
            }}
            onSelectedChange={(isSelected) => patch(type, { isSelected })}
            type={type}
            uploadingLabel={editorCopy.common.uploading}
          />
        );
      })}
    </div>
  );
}
