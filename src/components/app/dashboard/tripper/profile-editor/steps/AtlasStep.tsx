"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField, FormSelectField } from "@/components/ui/FormField";
import { ProfileCountryOptions } from "@/components/app/dashboard/tripper/profile-editor/ProfileCountryOptions";
import { PanelCard } from "@/components/common/PanelCard";
import { AtlasPlaceList } from "@/components/app/dashboard/tripper/profile-editor/steps/AtlasPlaceList";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { createProfileItemId, hasProfilePlace } from "@/lib/helpers/tripperProfileEditor";
import type { ProfileStepProps, TripperProfileStoredPlace } from "@/types/tripperProfile";

/** Adds countries and places. Without coordinates: the list never invents a pin. */
export function AtlasStep({ content, copy: editorCopy, locale, onChange }: ProfileStepProps) {
  const { places } = content;
  const { atlas: copy, common } = editorCopy;
  const [countryCode, setCountryCode] = useState("");
  const [city, setCity] = useState("");
  const [isLocalExpert, setIsLocalExpert] = useState(false);

  const trimmedCity = city.trim();
  const isDuplicate = !!countryCode && hasProfilePlace(places, countryCode, trimmedCity);

  const total = interpolateTemplate(copy.total, {
    countries: String(new Set(places.map((place) => place.countryCode)).size),
    places: String(places.filter((place) => place.city).length),
  });

  function handleAdd() {
    if (!countryCode || isDuplicate) return;
    const place: TripperProfileStoredPlace = {
      city: trimmedCity,
      coordinates: null,
      countryCode,
      id: createProfileItemId("place"),
      isLocalExpert,
    };
    onChange((current) => ({ ...current, places: [...current.places, place] }));
    setCity("");
    setIsLocalExpert(false);
  }

  return (
    <div className="flex flex-col gap-6" data-component="AtlasStep">
      <PanelCard meta={copy.addMeta}>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <FormSelectField
            id="atlas-country"
            label={copy.country.label}
            onChange={(e) => setCountryCode(e.target.value)}
            size="sm"
            value={countryCode}
          >
            <ProfileCountryOptions locale={locale} placeholder={copy.country.placeholder} selected={countryCode} />
          </FormSelectField>
          <FormField
            disabled={!countryCode}
            hint={copy.city.hint}
            id="atlas-city"
            label={copy.city.label}
            maxLength={TRIPPER_PROFILE_TEXT_LIMITS.city}
            onChange={(e) => setCity(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={countryCode ? undefined : copy.city.placeholder}
            size="sm"
            value={city}
          />
        </div>
        <label className="flex cursor-pointer items-start gap-3" htmlFor="atlas-local-expert">
          <input
            checked={isLocalExpert}
            className="mt-1 h-5 w-5 shrink-0 accent-primary"
            id="atlas-local-expert"
            onChange={(e) => setIsLocalExpert(e.target.checked)}
            type="checkbox"
          />
          <span>
            <span className="block text-sm font-medium text-ink">{copy.localExpert.label}</span>
            <span className="block text-xs text-neutral-500">{copy.localExpert.hint}</span>
          </span>
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-xs text-red-700">
            {isDuplicate ? copy.duplicate : null}
          </p>
          <Button
            disabled={!countryCode || isDuplicate}
            onClick={handleAdd}
            size="md"
            type="button"
            variant="secondary"
          >
            {copy.addCta}
            <Plus aria-hidden />
          </Button>
        </div>
      </PanelCard>

      <PanelCard meta={total}>
        <AtlasPlaceList
          commonCopy={common}
          copy={copy}
          locale={locale}
          onRemove={(id) =>
            onChange((current) => ({ ...current, places: current.places.filter((place) => place.id !== id) }))
          }
          places={places}
        />
      </PanelCard>
    </div>
  );
}
