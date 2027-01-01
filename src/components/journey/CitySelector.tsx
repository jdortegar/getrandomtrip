"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";
import { useComboboxKeyboard } from "@/hooks/useComboboxKeyboard";
import { cn } from "@/lib/utils";
import type { CityResult } from "@/lib/geo/types";

/** Locale-aware fallbacks: this primitive resolves its own locale from the route. */
const PLACEHOLDER_COPY: Record<
  "en" | "es",
  { city: string; countryFirst: string; noResults: string; typeMore: string }
> = {
  en: {
    city: "Departure city",
    countryFirst: "Select a country first",
    noResults: "No cities found.",
    typeMore: "Type at least 2 characters...",
  },
  es: {
    city: "Ciudad de salida",
    countryFirst: "Selecciona un país primero",
    noResults: "No se encontraron ciudades.",
    typeMore: "Escribe al menos 2 caracteres...",
  },
};

const EMPTY_CITIES: CityResult[] = [];

interface CitySelectorProps {
  className?: string;
  /** Classes for the outer wrapper (e.g. flex sizing in a parent row) — className above targets the input itself. */
  containerClassName?: string;
  /**
   * ISO alpha-2 country code used to scope city search via /api/geo/cities.
   * Omit entirely (not "") for a global search across all countries — an
   * empty string means "scoped mode, country not chosen yet" and disables
   * the input until one is set.
   */
  countryCode?: string;
  disabled?: boolean;
  /** Input id, so a `<label htmlFor>` names the field. */
  id?: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onOptionSelect?: () => void;
  onSelect?: (city: CityResult) => void;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  value: string;
}

export default function CitySelector({
  className = "",
  containerClassName = "",
  countryCode,
  disabled = false,
  id,
  onChange,
  onKeyDown,
  onOptionSelect,
  onSelect,
  placeholder,
  size = "md",
  value,
}: CitySelectorProps) {
  const params = useParams();
  const lang = (params?.locale as string)?.startsWith("en") ? "en" : "es";

  const [result, setResult] = useState<{ key: string; cities: CityResult[] } | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isScoped = countryCode !== undefined;
  const hasCountry = !isScoped || Boolean(countryCode);
  const queryKey = JSON.stringify([lang, countryCode, value]);
  const canSearch = value.length >= 2 && hasCountry;
  // Results belong only to the query (including language/country) that produced them.
  // Until the debounced request finishes, show progress, not an empty result or stale option.
  const loading = canSearch && result?.key !== queryKey;
  const cities = canSearch && result?.key === queryKey ? result.cities : EMPTY_CITIES;

  const fetchCities = useCallback(
    async (query: string, key: string, signal: AbortSignal) => {
      try {
        const params = new URLSearchParams({ q: query, lang });
        if (countryCode) {
          params.set("countryCode", countryCode);
        }
        const res = await fetch(`/api/geo/cities?${params.toString()}`, { signal });
        const data = res.ok ? (await res.json()) as { results: CityResult[] } : { results: [] };
        if (!signal.aborted) setResult({ key, cities: data.results ?? [] });
      } catch (error) {
        if (signal.aborted) return;
        console.error("Error searching cities:", error);
        setResult({ key, cities: [] });
      }
    },
    [countryCode, lang],
  );

  // Debounced search — 100ms. Ignore any response from an obsolete request.
  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      fetchCities(value, queryKey, controller.signal);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [canSearch, value, queryKey, fetchCities]);

  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCitySelect = (city: CityResult) => {
    onChange(city.name);
    setOpen(false);
    onOptionSelect?.();
    onSelect?.(city);
  };

  const combobox = useComboboxKeyboard({
    items: cities,
    listOpen: open && hasCountry && !loading && cities.length > 0,
    onKeyDown,
    onPick: handleCitySelect,
    setOpen,
  });

  return (
    <div className={cn("relative", containerClassName)} ref={ref} data-component="CitySelector">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-gray-600" />
        <Input
          {...combobox.inputProps}
          autoComplete="off"
          className={cn(
            "border-transparent bg-gray-100 pl-11 ring-0 focus-visible:ring-0",
            size === "lg"
              ? "h-12 text-base"
              : size === "sm"
                ? "h-8 text-sm"
                : "h-10",
            className,
            open && "rounded-b-none",
          )}
          disabled={disabled || !hasCountry}
          id={id}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={
            hasCountry
              ? (placeholder ?? PLACEHOLDER_COPY[lang].city)
              : PLACEHOLDER_COPY[lang].countryFirst
          }
          type="text"
          value={value}
        />
      </div>

      {open && hasCountry && (
        <div className="absolute z-50 w-full -mt-px border border-gray-300 border-t-0 rounded-b-md bg-white shadow-lg max-h-60 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-2">
              <Loader2 className="animate-spin rounded-full h-4 w-4" />
            </div>
          ) : cities.length === 0 ? (
            <div className="px-4 py-2 text-sm text-gray-500">
              {value.length < 2
                ? PLACEHOLDER_COPY[lang].typeMore
                : PLACEHOLDER_COPY[lang].noResults}
            </div>
          ) : (
            <ul {...combobox.listProps}>
              {cities.map((city, index) => (
                <li
                  // Same-name towns share a country (several "Lisbon", US).
                  key={`${city.placeName}-${city.countryCode}-${index}`}
                  {...combobox.optionProps(index)}
                  className={cn(
                    "cursor-pointer px-4 py-2 text-left text-sm",
                    combobox.isActive(index) && "bg-gray-100",
                  )}
                  onClick={() => combobox.pick(city)}
                >
                  <div className="font-medium">{city.name}</div>
                  {city.placeName !== city.name && (
                    <div className="text-xs text-gray-400">{city.placeName}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
