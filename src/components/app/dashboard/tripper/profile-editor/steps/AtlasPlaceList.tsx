"use client";

import { ChevronDown, Pencil, X } from "lucide-react";
import { countryLabel } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStoredPlace } from "@/types/tripperProfile";

interface AtlasPlaceListProps {
  commonCopy: TripperProfileEditorDict["common"];
  copy: TripperProfileEditorDict["atlas"];
  locale: string;
  onEdit: (place: TripperProfileStoredPlace) => void;
  onRemove: (id: string) => void;
  onRemoveCountry: (countryCode: string) => void;
  /** The country that was just added to, shown open. */
  openCountryCode?: string;
  places: TripperProfileStoredPlace[];
}

const REMOVE_CLASS = cn(
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-500",
  "hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
);

/** The Tripper's map as a list: the countries as chips, then the cities of each one. */
export function AtlasPlaceList({
  commonCopy,
  copy,
  locale,
  onEdit,
  onRemove,
  onRemoveCountry,
  openCountryCode,
  places,
}: AtlasPlaceListProps) {
  if (places.length === 0) return <p className="text-sm text-neutral-500">{copy.listEmpty}</p>;

  const groups = groupPlacesByCountry(places).map(({ countryCode, places: inCountry }) => ({
    cities: inCountry.filter((place) => place.city),
    countryCode,
    name: countryLabel(countryCode, locale),
  }));

  return (
    <div className="flex flex-col gap-5" data-component="AtlasPlaceList">
      <ul className="flex flex-wrap gap-2">
        {groups.map(({ countryCode, name }) => (
          <li
            className="flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-ground pl-3 text-xs text-ink"
            key={countryCode}
          >
            <span aria-hidden className="text-[11px] text-neutral-500">
              {countryCode}
            </span>
            <span className="min-w-0 break-words" suppressHydrationWarning>
              {name}
            </span>
            <button
              aria-label={`${commonCopy.remove}: ${name}`}
              className={cn(REMOVE_CLASS, "h-8 w-8 rounded-full")}
              onClick={() => onRemoveCountry(countryCode)}
              suppressHydrationWarning
              type="button"
            >
              <X aria-hidden className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3">
        {groups.map(({ cities, countryCode, name }) => (
          <details className="group" key={countryCode} open={countryCode === openCountryCode || undefined}>
            <summary
              className={cn(
                "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded border-l-[3px] border-primary/50 bg-primary/10 px-3 py-2",
                "hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                "[&::-webkit-details-marker]:hidden",
              )}
            >
              <span
                className="min-w-0 flex-1 break-words font-barlow-condensed text-[22px] font-bold leading-tight text-primary"
                suppressHydrationWarning
              >
                {name}
              </span>
              <span className="text-xs text-neutral-600">
                {interpolateTemplate(cities.length === 1 ? copy.countOne : copy.countMany, {
                  count: String(cities.length),
                })}
              </span>
              <ChevronDown aria-hidden className="h-5 w-5 text-primary transition-transform group-open:rotate-180" />
            </summary>
            {cities.length === 0 ? (
              <p className="px-3 py-3 text-sm text-neutral-500">{copy.countryOnly}</p>
            ) : (
              <ul className="divide-y divide-gray-100 pl-3">
                {cities.map((place) => (
                  <li className="flex items-center justify-between gap-3 text-sm text-ink" key={place.id}>
                    <span className="min-w-0 flex-1 break-words">{place.city}</span>
                    <button
                      aria-label={`${copy.edit}: ${place.city}`}
                      className={REMOVE_CLASS}
                      onClick={() => onEdit(place)}
                      type="button"
                    >
                      <Pencil aria-hidden className="h-4 w-4" />
                    </button>
                    <button
                      aria-label={`${commonCopy.remove}: ${place.city}, ${name}`}
                      className={REMOVE_CLASS}
                      onClick={() => onRemove(place.id)}
                      suppressHydrationWarning
                      type="button"
                    >
                      <X aria-hidden className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
