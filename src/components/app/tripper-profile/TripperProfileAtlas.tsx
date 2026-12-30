"use client";

import { useMemo, useState } from "react";
import { TripperProfileAtlasMap } from "@/components/app/tripper-profile/TripperProfileAtlasMap";
import { TripperProfileAtlasPanel } from "@/components/app/tripper-profile/TripperProfileAtlasPanel";
import { TripperProfileSectionHeading } from "@/components/app/tripper-profile/TripperProfileSectionHeading";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { countryLabel } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import { atlasPlaces, isCountryWithCities } from "@/lib/tripper-profile/atlas";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfilePlace, TripperProfileStoryOption } from "@/types/tripper";

interface TripperProfileAtlasProps {
  copy: TripperPublicProfileDict["atlas"];
  firstName: string;
  locale: string;
  places: TripperProfilePlace[];
  stories: TripperProfileStoryOption[];
}

/** Places the Tripper has visited or written about: the map and, beside it, the countries. */
export function TripperProfileAtlas({ copy, firstName, locale, places, stories }: TripperProfileAtlasProps) {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);

  const placesWithStories = useMemo(() => atlasPlaces(places, stories), [places, stories]);
  const mapPlaces = useMemo(
    () => placesWithStories.filter((place) => !isCountryWithCities(place, placesWithStories)),
    [placesWithStories],
  );
  const countries = groupPlacesByCountry(mapPlaces).length;
  const hasDots = mapPlaces.some((place) => place.countryCode === selectedCountry && place.coordinates);

  return (
    <section
      aria-labelledby="tripper-atlas-title"
      className="scroll-mt-32 bg-secondary-100 py-12 md:py-16"
      data-component="TripperProfileAtlas"
      id={TRIPPER_PROFILE_ANCHORS.atlas}
    >
      <div className="rt-container">
        <TripperProfileSectionHeading aside={copy.aside} eyebrow={copy.eyebrow} id="tripper-atlas-title" title={copy.title} />
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-secondary-200">
          <div className={cn("grid grid-cols-1", "lg:min-h-[510px] lg:grid-cols-[minmax(0,1fr)_300px]")}>
            <div className="relative flex flex-col bg-secondary-100">
              <div className="relative z-10 px-5 pt-[18px]">
                <p className="text-[11px] uppercase tracking-[0.1em] text-ink">
                  {interpolateTemplate(copy.summary, { countries: String(countries), places: String(mapPlaces.length) })}
                </p>
              </div>
              <div className="relative z-0 h-[264px] lg:-mt-2 lg:h-[420px]">
                <TripperProfileAtlasMap
                  copy={copy}
                  countryName={(code) => countryLabel(code, locale)}
                  label={interpolateTemplate(copy.mapLabel, { name: firstName })}
                  onSelectCountry={setSelectedCountry}
                  places={mapPlaces}
                  selectedCountry={selectedCountry}
                />
              </div>
              <p className="px-5 pb-3 text-[11px] text-ink">
                {selectedCountry ? (hasDots ? copy.placesHint : null) : copy.mapHint}
                <span className="mt-1 block text-neutral-600">{copy.credit}</span>
              </p>
            </div>
            <div className="relative border-t border-secondary-200 lg:border-l lg:border-t-0">
              <TripperProfileAtlasPanel
                copy={copy}
                locale={locale}
                onSelectCountry={setSelectedCountry}
                places={placesWithStories}
                selectedCountry={selectedCountry}
              />
            </div>
          </div>
        </div>
        <p className="mt-6 text-xs text-neutral-600">{interpolateTemplate(copy.disclaimer, { name: firstName })}</p>
      </div>
    </section>
  );
}
