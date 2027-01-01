"use client";

import { useState, type KeyboardEvent } from "react";
import CitySelector from "@/components/journey/CitySelector";
import CountrySelector from "@/components/journey/CountrySelector";
import { FieldMeta } from "@/components/ui/FieldMeta";
import { formControlSizes, type FormControlSize } from "@/components/ui/formControlClass";
import { useHydrated } from "@/hooks/useHydrated";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { countryLabel, isIsoCountryCode } from "@/lib/geo/countryOptions";
import type { CityResult } from "@/lib/geo/types";
import { findCountryCode } from "@/lib/tripper-profile/places";
import { cn } from "@/lib/utils";

interface ProfilePlace {
  city: string;
  /** ISO 3166-1 alpha-2 code; empty while no country is chosen. */
  countryCode: string;
}

interface ProfilePlaceFieldsProps extends ProfilePlace {
  copy: {
    city: { hint: string; label: string; placeholder: string };
    country: { label: string; placeholder: string };
  };
  /** The fields are `<idPrefix>-country` and `<idPrefix>-city`. */
  idPrefix: string;
  locale: string;
  onChange: (place: ProfilePlace) => void;
  onCitySelect?: (city: CityResult) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /** Shown while the typed country is not one from the list. */
  pickCountryHint: string;
  /** "default" matches the full-size dashboard forms. */
  size?: FormControlSize;
}

/** The Journey pickers at the size of the other editor fields. */
const selectorClass = cn(
  "text-base text-ink",
  "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20",
);

const selectorSizeClass: Record<FormControlSize, string> = {
  default: "h-[50px] rounded-xl md:text-base",
  sm: "h-11 rounded-lg sm:text-[15px] md:text-[15px]",
};

/** Country and city with the Journey's search; callers can require an explicit city selection. */
export function ProfilePlaceFields({
  city,
  copy,
  countryCode,
  idPrefix,
  locale,
  onChange,
  onCitySelect,
  onKeyDown,
  pickCountryHint,
  size = "sm",
}: ProfilePlaceFieldsProps) {
  const { label: labelClass, stack: stackClass } = formControlSizes[size];
  const isHydrated = useHydrated();
  /** What was typed or picked; until then, the name of the stored country. */
  const [typedCountry, setTypedCountry] = useState<string | null>(null);
  /** The country the city belongs to, kept while another one is being typed. */
  const [cityCountryCode, setCityCountryCode] = useState(countryCode);
  // Server and browser name some countries differently, so the name waits for the browser.
  const storedCountry = isHydrated && countryCode ? countryLabel(countryCode, locale) : "";
  const countryText = typedCountry ?? storedCountry;

  function handleCountry(name: string, pickedCode: string) {
    const code = isIsoCountryCode(pickedCode) ? pickedCode : findCountryCode(name, locale);
    setTypedCountry(name);
    if (code) setCityCountryCode(code);
    const isOtherCountry = code !== "" && cityCountryCode !== "" && code !== cityCountryCode;
    onChange({ city: isOtherCountry ? "" : city, countryCode: code });
  }

  return (
    <div className={cn("grid grid-cols-1 gap-5", "sm:grid-cols-2 sm:gap-4")} data-component="ProfilePlaceFields">
      <div className={cn("flex flex-col", stackClass)}>
        <label className={labelClass} htmlFor={`${idPrefix}-country`}>
          {copy.country.label}
        </label>
        <CountrySelector
          aria-describedby={`${idPrefix}-country-hint`}
          className={cn(selectorClass, selectorSizeClass[size])}
          id={`${idPrefix}-country`}
          onChange={handleCountry}
          onKeyDown={onKeyDown}
          placeholder={copy.country.placeholder}
          value={countryText}
        />
        <div id={`${idPrefix}-country-hint`}>
          <FieldMeta hint={typedCountry && !countryCode ? pickCountryHint : undefined} />
        </div>
      </div>
      <div className={cn("flex flex-col", stackClass)}>
        <label className={labelClass} htmlFor={`${idPrefix}-city`}>
          {copy.city.label}
        </label>
        <CitySelector
          className={cn(selectorClass, selectorSizeClass[size])}
          countryCode={countryCode}
          id={`${idPrefix}-city`}
          onChange={(value) => onChange({ city: value.slice(0, TRIPPER_PROFILE_TEXT_LIMITS.city), countryCode })}
          onKeyDown={onKeyDown}
          onSelect={onCitySelect}
          placeholder={copy.city.placeholder}
          value={city}
        />
        <FieldMeta hint={copy.city.hint} />
      </div>
    </div>
  );
}
