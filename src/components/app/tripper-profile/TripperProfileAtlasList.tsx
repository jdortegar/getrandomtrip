import { ChevronDown } from "lucide-react";
import { TripperProfilePlaceArticles } from "@/components/app/tripper-profile/TripperProfilePlaceArticles";
import { countryLabel } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileAtlasPlace } from "@/types/tripperProfile";

interface TripperProfileAtlasListProps {
  copy: TripperPublicProfileDict["atlas"];
  locale: string;
  places: TripperProfileAtlasPlace[];
  /** Shows only this country, open. */
  selectedCountry: string | null;
}

/** List view of the atlas: the countries, each one opening its places. */
export function TripperProfileAtlasList({ copy, locale, places, selectedCountry }: TripperProfileAtlasListProps) {
  const groups = groupPlacesByCountry(places).filter(
    ({ countryCode }) => !selectedCountry || countryCode === selectedCountry,
  );

  return (
    <div className="flex flex-col gap-2.5 p-5 lg:p-6" data-component="TripperProfileAtlasList">
      {groups.map(({ countryCode, places: inCountry }) => {
        const cities = inCountry.filter((place) => place.city).length;
        return (
          <details className="group" key={`${countryCode}-${selectedCountry}`} open={countryCode === selectedCountry}>
            <summary
              className={cn(
                "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded border-l-[3px] border-secondary-400 bg-secondary-100 px-3 py-2",
                "hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                "[&::-webkit-details-marker]:hidden",
              )}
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
  );
}
