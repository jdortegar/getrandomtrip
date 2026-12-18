"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";
import { useComboboxKeyboard } from "@/hooks/useComboboxKeyboard";
import { cn } from "@/lib/utils";
import type { CountryResult } from "@/lib/geo/types";

/** Locale-aware fallbacks: this primitive resolves its own locale from the route. */
const EMPTY_COPY: Record<"en" | "es", { noResults: string; typeMore: string }> = {
  en: { noResults: "No countries found.", typeMore: "Type at least 2 characters..." },
  es: { noResults: "No se encontraron países.", typeMore: "Escribe al menos 2 caracteres..." },
};

interface CountrySelectorProps {
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  value: string;
  onChange: (name: string, code: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** Input id, so a `<label htmlFor>` names the field. */
  id?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  size?: "sm" | "md" | "lg";
}

export default function CountrySelector({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  value,
  onChange,
  placeholder = "País de salida",
  className = "",
  disabled = false,
  id,
  onKeyDown,
  size = "md",
}: CountrySelectorProps) {
  const params = useParams();
  const lang = (params?.locale as string)?.startsWith("en") ? "en" : "es";

  const [countries, setCountries] = useState<CountryResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const fetchCountries = useCallback(
    async (query: string) => {
      if (query.length < 2) {
        setCountries([]);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(
          `/api/geo/countries?q=${encodeURIComponent(query)}&lang=${lang}`,
        );
        if (!res.ok) {
          setCountries([]);
          return;
        }
        const data = (await res.json()) as { results: CountryResult[] };
        setCountries(data.results ?? []);
      } catch (error) {
        console.error("Error searching countries:", error);
        setCountries([]);
      } finally {
        setLoading(false);
      }
    },
    [lang],
  );

  // Debounced search — 100ms matches existing UX
  // A prefilled, closed field shows no suggestions, so it does not search.
  useEffect(() => {
    if (!open) return;
    const timeoutId = setTimeout(() => {
      fetchCountries(value);
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [open, value, fetchCountries]);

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

  const handleCountrySelect = (country: CountryResult) => {
    onChange(country.name, country.code);
    setOpen(false);
  };

  const combobox = useComboboxKeyboard({
    items: countries,
    listOpen: open && !loading && countries.length > 0,
    onKeyDown,
    onPick: handleCountrySelect,
    setOpen,
  });

  return (
    <div className="relative" ref={ref} data-component="CountrySelector">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-gray-600" />
        <Input
          {...combobox.inputProps}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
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
          disabled={disabled}
          id={id}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value, "");
            setOpen(true);
          }}
          placeholder={placeholder}
          type="text"
          value={value}
        />
      </div>

      {open && (
        <div className="absolute z-50 w-full -mt-px bg-white border border-gray-300 border-t-0 rounded-b-md shadow-lg max-h-60 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-2">
              <Loader2 className="animate-spin rounded-full h-4 w-4" />
            </div>
          ) : countries.length === 0 ? (
            <div className="px-4 py-2 text-sm text-gray-500">
              {value.length < 2
                ? EMPTY_COPY[lang].typeMore
                : EMPTY_COPY[lang].noResults}
            </div>
          ) : (
            <ul {...combobox.listProps}>
              {countries.map((country, index) => (
                <li
                  key={country.code}
                  {...combobox.optionProps(index)}
                  className={cn(
                    "cursor-pointer px-4 py-2 text-left text-sm",
                    combobox.isActive(index) && "bg-gray-100",
                  )}
                  onClick={() => combobox.pick(country)}
                >
                  {country.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
