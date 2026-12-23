"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AtlasPlaceList } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasPlaceList";
import { PanelCard } from "@/components/common/PanelCard";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { useHydrated } from "@/hooks/useHydrated";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { countryOptions } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import {
  addProfilePlace,
  findCountryCode,
  removeProfileCountry,
  removeProfilePlace,
} from "@/lib/tripper-profile/places";
import type { ProfileStepProps } from "@/types/tripperProfile";

/** Adds countries and places. Without coordinates: the list never invents a pin. */
export function AtlasStep({ content, copy: editorCopy, locale, onChange }: ProfileStepProps) {
  const { places } = content;
  const { atlas: copy, common } = editorCopy;
  const isHydrated = useHydrated();
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [openCountryCode, setOpenCountryCode] = useState("");
  const countryCode = findCountryCode(country, locale);

  const total = interpolateTemplate(copy.total, {
    countries: String(new Set(places.map((place) => place.countryCode)).size),
    places: String(places.filter((place) => place.city).length),
  });

  function handleAdd() {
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
    setCity("");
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <FormField
            autoComplete="off"
            id="atlas-country"
            label={copy.country.label}
            list="atlas-country-options"
            onChange={(e) => {
              setCountry(e.target.value);
              setMessage("");
            }}
            onKeyDown={addOnEnter}
            placeholder={copy.country.placeholder}
            size="sm"
            value={country}
          />
          <datalist id="atlas-country-options">
            {isHydrated ? countryOptions(locale).map(({ label, value }) => <option key={value} value={label} />) : null}
          </datalist>
          <FormField
            autoComplete="off"
            disabled={!countryCode}
            id="atlas-city"
            label={copy.city.label}
            maxLength={TRIPPER_PROFILE_TEXT_LIMITS.city}
            onChange={(e) => {
              setCity(e.target.value);
              setMessage("");
            }}
            onKeyDown={addOnEnter}
            placeholder={countryCode ? undefined : copy.city.placeholder}
            size="sm"
            value={city}
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-neutral-500">{copy.city.hint}</p>
          <Button className="text-sm" onClick={handleAdd} size="md" type="button" variant="secondary">
            {copy.addCta}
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
