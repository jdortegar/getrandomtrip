"use client";

import { X } from "lucide-react";
import { countryLabel } from "@/lib/geo/countryOptions";
import { groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStoredPlace } from "@/types/tripperProfile";

interface AtlasPlaceListProps {
  commonCopy: TripperProfileEditorDict["common"];
  copy: TripperProfileEditorDict["atlas"];
  locale: string;
  onRemove: (id: string) => void;
  places: TripperProfileStoredPlace[];
}

/** The Tripper's map as a list: one block per country with its cities and towns. */
export function AtlasPlaceList({ commonCopy, copy, locale, onRemove, places }: AtlasPlaceListProps) {
  if (places.length === 0) return <p className="text-sm text-neutral-500">{copy.listEmpty}</p>;

  return (
    <ul className="divide-y divide-gray-100" data-component="AtlasPlaceList">
      {groupPlacesByCountry(places).map(({ countryCode, places: inCountry }) => {
        const country = countryLabel(countryCode, locale);
        return (
          <li className="py-4 first:pt-0 last:pb-0" key={countryCode}>
            <p className="font-semibold text-ink">{country}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {inCountry.map((place) => (
                <li
                  className="flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-gray-200 bg-ground pl-3 text-sm text-ink"
                  key={place.id}
                >
                  <span className="min-w-0 py-1">
                    <span className="block break-words">{place.city || copy.countryOnly}</span>
                    {place.isLocalExpert ? (
                      <span className="block text-xs text-primary">{copy.localExpertBadge}</span>
                    ) : null}
                  </span>
                  <button
                    aria-label={`${commonCopy.remove}: ${place.city ? `${place.city}, ${country}` : country}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    onClick={() => onRemove(place.id)}
                    type="button"
                  >
                    <X aria-hidden className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
