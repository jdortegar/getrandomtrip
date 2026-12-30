"use client";

import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import { TripperProfilePlaceArticles } from "@/components/app/tripper-profile/TripperProfilePlaceArticles";
import { countryLabel } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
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

/** Atlas side panel: the countries, one open at a time, in step with the map. */
export function TripperProfileAtlasPanel({
  copy,
  locale,
  onSelectCountry,
  places,
  selectedCountry,
}: TripperProfileAtlasPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // A country picked on the map may sit below the fold of a long list; move the list, never the page.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>("details[open]");
    if (!list || !row) return;
    const isInView = row.offsetTop >= list.scrollTop && row.offsetTop + row.offsetHeight <= list.scrollTop + list.clientHeight;
    if (!isInView) list.scrollTop = row.offsetTop;
  }, [selectedCountry]);

  return (
    <div className="flex min-h-0 flex-col gap-4 p-5 lg:absolute lg:inset-0" data-component="TripperProfileAtlasPanel">
      <TripperProfileEyebrow>{copy.atlasEyebrow}</TripperProfileEyebrow>
      <div className="relative flex min-h-0 flex-col gap-2.5 lg:flex-1 lg:overflow-y-auto" ref={listRef}>
        {groupPlacesByCountry(places).map(({ countryCode, places: inCountry }) => {
          const isSelected = countryCode === selectedCountry;
          const cities = inCountry.filter((place) => place.city).length;
          return (
            <details className="group shrink-0" key={countryCode} open={isSelected}>
              <summary
                className={cn(
                  "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded border-l-[3px] border-secondary-400 bg-secondary-100 px-3 py-2",
                  "hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                  "[&::-webkit-details-marker]:hidden",
                )}
                onClick={(event) => {
                  event.preventDefault();
                  onSelectCountry(isSelected ? null : countryCode);
                }}
              >
                <span
                  className="min-w-0 flex-1 break-words font-barlow-condensed text-[22px] font-bold leading-tight text-primary"
                  suppressHydrationWarning
                >
                  {countryLabel(countryCode, locale)}
                </span>
                {cities > 0 ? (
                  <span className="text-[11px] text-neutral-600">
                    {interpolateTemplate(cities === 1 ? copy.countOne : copy.countMany, { count: String(cities) })}
                  </span>
                ) : null}
                <ChevronDown
                  aria-hidden
                  className="h-5 w-5 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <ul className="divide-y divide-gray-200 px-3">
                {inCountry.map((place) => (
                  <li
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-1.5 text-[13px] text-ink"
                    key={place.id}
                  >
                    <span className="min-w-0 break-words">{place.city ?? copy.wholeCountry}</span>
                    <TripperProfilePlaceArticles copy={copy} place={place} />
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}
