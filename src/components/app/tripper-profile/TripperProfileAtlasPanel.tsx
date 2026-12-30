"use client";

import { RotateCcw } from "lucide-react";
import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import { TripperProfilePlaceArticles } from "@/components/app/tripper-profile/TripperProfilePlaceArticles";
import { ButtonV2 } from "@/components/ui/ButtonV2";
import { countryLabel } from "@/lib/geo/countryOptions";
import { groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileAtlasPlace } from "@/types/tripperProfile";

interface TripperProfileAtlasPanelProps {
  copy: TripperPublicProfileDict["atlas"];
  locale: string;
  onSelectCountry: (countryCode: string | null) => void;
  places: TripperProfileAtlasPlace[];
  selectedCountry: string | null;
}

/** Rows added only to hold articles about a whole country are not places visited. */
const visitedCount = (places: TripperProfileAtlasPlace[]) => places.filter(({ id }) => !id.startsWith("country-")).length;

/** Atlas side panel: country chips with counts, reset, and the place list. */
export function TripperProfileAtlasPanel({
  copy,
  locale,
  onSelectCountry,
  places,
  selectedCountry,
}: TripperProfileAtlasPanelProps) {
  const groups = groupPlacesByCountry(places);
  const listed = selectedCountry ? places.filter((place) => place.countryCode === selectedCountry) : places;

  return (
    <div className="flex min-h-0 flex-col gap-4 p-5 lg:absolute lg:inset-0" data-component="TripperProfileAtlasPanel">
      <TripperProfileEyebrow>{copy.atlasEyebrow}</TripperProfileEyebrow>
      <ul className="flex flex-wrap gap-2 lg:grid lg:grid-cols-2">
        {groups.map((group) => {
          const isSelected = selectedCountry === group.countryCode;
          return (
            <li key={group.countryCode}>
              <button
                aria-pressed={isSelected}
                className={cn(
                  "flex min-h-11 w-full items-center justify-between gap-2 rounded-full border px-2.5 text-left text-[13px] transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isSelected ? "border-primary bg-primary text-white" : "border-gray-200 bg-ground text-ink hover:border-primary",
                )}
                onClick={() => onSelectCountry(isSelected ? null : group.countryCode)}
                type="button"
              >
                <span className="truncate" suppressHydrationWarning>
                  {countryLabel(group.countryCode, locale)}
                </span>
                <span className="text-xs tabular-nums">{visitedCount(group.places)}</span>
              </button>
            </li>
          );
        })}
        <li className="lg:col-span-2">
          <ButtonV2
            aria-pressed={selectedCountry === null}
            className={cn(
              "min-h-11 w-full justify-between gap-3 rounded-full px-2.5 text-[13px]",
              selectedCountry && "border-gray-200 bg-ground text-ink hover:border-primary hover:bg-ground",
            )}
            onClick={() => onSelectCountry(null)}
            size="sm"
          >
            {copy.allCountries}
            <RotateCcw aria-hidden />
          </ButtonV2>
        </li>
      </ul>
      <div className="flex items-baseline justify-between border-b border-gray-200 pb-2">
        <h3 className="font-barlow-condensed text-2xl font-bold leading-none text-ink lg:text-[23px]" suppressHydrationWarning>
          {selectedCountry ? countryLabel(selectedCountry, locale) : copy.listTitle}
        </h3>
        <span className="text-xs tabular-nums text-neutral-500">{visitedCount(listed)}</span>
      </div>
      <ul className="-mt-2 max-h-64 min-h-0 divide-y divide-gray-200 overflow-y-auto lg:max-h-none lg:flex-1">
        {listed.map((place) => (
          <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2" key={place.id}>
            <span className="min-w-0">
              <span className="block break-words text-[13px] text-ink">{place.city ?? copy.wholeCountry}</span>
              <span className="block text-[11px] text-neutral-500" suppressHydrationWarning>
                {countryLabel(place.countryCode, locale)}
              </span>
            </span>
            <TripperProfilePlaceArticles copy={copy} place={place} />
          </li>
        ))}
      </ul>
    </div>
  );
}
