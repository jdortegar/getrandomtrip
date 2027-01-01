"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import DestinationCard from "./DestinationCard";
import { fetchAvoidCities } from "@/lib/api/avoid-cities";
import { resolveCountryCode } from "@/lib/geo/countryNameToCode";
import {
  avoidCityScope,
  isSameAvoidCity,
  selectAvoidCities,
  type AvoidCity,
} from "@/lib/helpers/avoid-cities";
import {
  avoidCityLabelsEqual,
  MAX_AVOID_DESTINATIONS,
} from "@/lib/helpers/avoid-destinations";
import { getCityImage } from "@/lib/api/unsplash";
import AvoidSearchModal, {
  type AvoidSearchModalLabels,
} from "./AvoidSearchModal";
import { Button } from "@/components/ui/Button";

export interface AvoidGridLabels {
  loading: string;
  empty: string;
  otherDestinationsButton: string;
  searchModal: AvoidSearchModalLabels;
}

export interface AvoidGridProps {
  /** Selected cities, from the same query that `onAvoidDestinationsChange` patches. */
  avoidDestinations: string[];

  experienceLevel?: string;

  labels: AvoidGridLabels;

  onAvoidDestinationsChange: (cities: string[]) => void;

  originCity?: string;

  originCountry?: string;

  tripperExperienceDestinations?: Array<{ city: string; country: string }>;

  /** When false, destinations render as filter chips (same style as JourneyFiltersForm FilterSeg). */
  showImages?: boolean;
}

function filterOutPackageDestinations(
  cities: AvoidCity[],
  tripperExperienceDestinations: Array<{ city: string; country: string }> = [],
): AvoidCity[] {
  return cities.filter(
    (city) =>
      !tripperExperienceDestinations.some((pkg) =>
        isSameAvoidCity(city, pkg.city, resolveCountryCode(pkg.country)),
      ),
  );
}

export default function AvoidGrid({
  avoidDestinations,
  experienceLevel,
  labels,
  onAvoidDestinationsChange,
  originCity: originCityProp,
  originCountry: originCountryProp,
  showImages = true,
  tripperExperienceDestinations,
}: AvoidGridProps) {
  const params = useParams();
  const locale = (params?.locale as string) ?? "es";
  const [showSearch, setShowSearch] = useState(false);
  const [suggestions, setSuggestions] = useState<
    Array<{
      slug: string;
      city: string;
      country: string;
      image?: string | null;
    }>
  >([]);
  // Which query the current suggestions belong to, so a changed origin or level
  // shows the loading message instead of the previous cities.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const originCity = originCityProp ?? "";
  const originCountryCode = resolveCountryCode(originCountryProp);
  const scope = avoidCityScope(experienceLevel ?? "modo-explora");

  const queryKey = JSON.stringify([
    originCountryCode,
    originCity,
    scope,
    locale,
    tripperExperienceDestinations,
  ]);
  const hasLoaded = loadedKey === queryKey;
  const visibleSuggestions = hasLoaded ? suggestions : [];

  useEffect(() => {
    let cancelled = false;

    async function loadCities() {
      const cities = originCountryCode
        ? await fetchAvoidCities(originCountryCode, scope)
        : [];
      if (cancelled) return;

      const options = selectAvoidCities(
        filterOutPackageDestinations(cities, tripperExperienceDestinations),
        { locale, originCity, originCountryCode },
      );
      const withImages = await Promise.all(
        options.map(async ({ city, country, imageCity, imageCountry, slug }) => ({
          city,
          country,
          image: await getCityImage(imageCity, imageCountry),
          slug,
        })),
      );
      if (cancelled) return;

      setSuggestions(withImages);
      setLoadedKey(queryKey);
    }

    void loadCities();

    return () => {
      cancelled = true;
    };
  }, [
    locale,
    originCity,
    originCountryCode,
    queryKey,
    scope,
    tripperExperienceDestinations,
  ]);

  const isAvoided = (city: string) =>
    avoidDestinations.some((name) => avoidCityLabelsEqual(name, city));

  const toggleCity = (city: string) => {
    if (isAvoided(city)) {
      onAvoidDestinationsChange(
        avoidDestinations.filter((name) => !avoidCityLabelsEqual(name, city)),
      );
    } else if (avoidDestinations.length < MAX_AVOID_DESTINATIONS) {
      onAvoidDestinationsChange([...avoidDestinations, city]);
    }
  };

  return (
    <div className="space-y-4" data-component="AvoidGrid">
      <div className="w-full">
        {/* Grid: 3 col mobile, 4 col desktop */}
        <div
          className={`grid w-full grid-cols-3 md:grid-cols-4 ${showImages ? "gap-4" : "gap-2"}`}
        >
          {visibleSuggestions.length === 0 ? (
            <div className="col-span-3 py-8 text-center text-ink md:col-span-4">
              {hasLoaded ? labels.empty : labels.loading}
            </div>
          ) : (
            visibleSuggestions.map((d) => (
              <DestinationCard
                isSelected={isAvoided(d.city)}
                key={d.slug}
                onToggle={() => toggleCity(d.city)}
                suggestion={d}
                variant={showImages ? "image" : "chip"}
              />
            ))
          )}
        </div>

        <div className="mt-6 flex justify-center">
          <Button
            className="font-medium normal-case underline"
            onClick={() => setShowSearch(true)}
            variant="link"
          >
            {labels.otherDestinationsButton}
          </Button>
        </div>
      </div>

      <AvoidSearchModal
        current={avoidDestinations}
        labels={labels.searchModal}
        onChange={onAvoidDestinationsChange}
        onClose={() => setShowSearch(false)}
        open={showSearch}
      />
    </div>
  );
}
