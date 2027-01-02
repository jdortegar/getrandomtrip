"use client";

import { useEffect, useState } from "react";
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
import type { CityResult } from "@/lib/geo/types";
import type { ProfileStepProps, TripperProfileStoredPlace } from "@/types/tripperProfile";

/** Adds countries and explicitly selected places. The list never invents a pin. */
export function AtlasStep({ content, copy: editorCopy, locale, onChange }: ProfileStepProps) {
  const { places } = content;
  const { atlas: copy, common } = editorCopy;
  const [place, setPlace] = useState({ city: "", countryCode: "" });
  const [selected, setSelected] = useState<CityResult | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const [openCountryCode, setOpenCountryCode] = useState("");

  const total = [
    countTemplate(new Set(places.map((item) => item.countryCode)).size, copy.countryOne, copy.countryMany),
    countTemplate(places.filter((item) => item.city).length, copy.countOne, copy.countMany),
  ].join(" · ");

  // Editing from the list brings the selection control into focus without
  // changing the saved item.
  useEffect(() => {
    if (editingId) document.getElementById("atlas-city")?.focus();
  }, [editingId]);

  function reset(countryCode = "") {
    setPlace({ city: "", countryCode });
    setSelected(null);
    setEditingId(undefined);
    setMessage("");
  }

  function handleSelect(city: CityResult) {
    if (city.countryCode !== place.countryCode) return;
    setSelected(city);
    setMessage("");
  }

  function handleEdit(item: TripperProfileStoredPlace) {
    setPlace({ city: item.city, countryCode: item.countryCode });
    setSelected(null);
    setEditingId(item.id);
    setMessage("");
  }

  function handleAdd() {
    const { city, countryCode } = place;
    if (!countryCode) {
      setMessage(copy.pickCountry);
      return;
    }
    const result = addProfilePlace(places, countryCode, city, selected ?? undefined, editingId);
    if (!result.ok) {
      setMessage(copy[result.reason]);
      return;
    }
    onChange((current) => ({ ...current, places: result.places }));
    reset(countryCode);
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
          key={editingId ?? "add"}
          locale={locale}
          onChange={(next) => {
            setPlace(next);
            setSelected(null);
            setMessage("");
          }}
          onCitySelect={handleSelect}
          onKeyDown={addOnEnter}
          pickCountryHint={common.pickCountry}
        />
        {selected && <p className="break-words text-sm text-ink">{selected.placeName}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {editingId && (
            <Button onClick={() => reset(place.countryCode)} size="md" type="button" variant="ghost">
              {copy.cancelEdit}
            </Button>
          )}
          <Button className="text-sm" onClick={handleAdd} size="md" type="button" variant="secondary">
            {editingId ? copy.updateCta : copy.addCta}
            <Plus aria-hidden />
          </Button>
        </div>
        <p aria-live="polite" className="text-sm text-neutral-700 empty:hidden">
          {message}
        </p>
      </PanelCard>

      <PanelCard meta={total}>
        <AtlasPlaceList
          commonCopy={common}
          copy={copy}
          locale={locale}
          onEdit={handleEdit}
          onRemove={(id) => {
            if (id === editingId) reset(place.countryCode);
            onChange((current) => ({ ...current, places: removeProfilePlace(current.places, id) }));
          }}
          onRemoveCountry={(code) => {
            if (places.some((item) => item.id === editingId && item.countryCode === code)) reset();
            onChange((current) => ({ ...current, places: removeProfileCountry(current.places, code) }));
          }}
          openCountryCode={openCountryCode}
          places={places}
        />
      </PanelCard>
    </div>
  );
}
