"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ProfilePlaceFields } from "@/components/app/dashboard/tripper/profile-editor/ProfilePlaceFields";
import { AtlasPlaceList } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasPlaceList";
import { PanelCard } from "@/components/common/PanelCard";
import { Button } from "@/components/ui/Button";
import { countTemplate } from "@/lib/helpers/interpolateTemplate";
import {
  addProfilePlace,
  removeProfileCountry,
  removeProfilePlace,
} from "@/lib/tripper-profile/places";
import type { ProfileStepProps } from "@/types/tripperProfile";

/** Adds countries and places. Without coordinates: the list never invents a pin. */
export function AtlasStep({ content, copy: editorCopy, locale, onChange }: ProfileStepProps) {
  const { places } = content;
  const { atlas: copy, common } = editorCopy;
  const [place, setPlace] = useState({ city: "", countryCode: "" });
  const [message, setMessage] = useState("");
  const [openCountryCode, setOpenCountryCode] = useState("");

  const total = [
    countTemplate(new Set(places.map((item) => item.countryCode)).size, copy.countryOne, copy.countryMany),
    countTemplate(places.filter((item) => item.city).length, copy.countOne, copy.countMany),
  ].join(" · ");

  function handleAdd() {
    const { city, countryCode } = place;
    if (!countryCode) {
      setMessage(copy.pickCountry);
      return;
    }
    const result = addProfilePlace(places, countryCode, city);
    if (!result.ok) {
      setMessage(copy[result.reason]);
      return;
    }
    onChange((current) => ({ ...current, places: result.places }));
    setPlace({ city: "", countryCode });
    setMessage(copy.added);
    setOpenCountryCode(countryCode);
  }

  const addOnEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    handleAdd();
  };

  return (
    <div className="flex flex-col gap-6" data-component="AtlasStep">
      <PanelCard className="gap-5" meta={copy.addMeta}>
        <ProfilePlaceFields
          city={place.city}
          copy={copy}
          countryCode={place.countryCode}
          idPrefix="atlas"
          locale={locale}
          onChange={(next) => {
            setPlace(next);
            setMessage("");
          }}
          onKeyDown={addOnEnter}
          pickCountryHint={common.pickCountry}
        />
        <Button className="self-end text-sm" onClick={handleAdd} size="md" type="button" variant="secondary">
          {copy.addCta}
          <Plus aria-hidden />
        </Button>
        <p aria-live="polite" className="text-sm text-neutral-700 empty:hidden">
          {message}
        </p>
      </PanelCard>

      <PanelCard meta={total}>
        <AtlasPlaceList
          commonCopy={common}
          copy={copy}
          locale={locale}
          onRemove={(id) => onChange((current) => ({ ...current, places: removeProfilePlace(current.places, id) }))}
          onRemoveCountry={(code) =>
            onChange((current) => ({ ...current, places: removeProfileCountry(current.places, code) }))
          }
          openCountryCode={openCountryCode}
          places={places}
        />
      </PanelCard>
    </div>
  );
}
