"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { ProfilePlaceFields } from "@/components/app/dashboard/tripper/profile-editor/ProfilePlaceFields";
import { Button } from "@/components/ui/Button";
import { formLabelClass } from "@/components/ui/formControlClass";
import { addBlogDestination } from "@/lib/blog/destinations";
import { countryLabel } from "@/lib/geo/countryOptions";
import { cn } from "@/lib/utils";
import type { TripperBlogFormDict } from "@/lib/types/dictionary";
import type { BlogDestination } from "@/types/blog";

interface BlogDestinationsFieldProps {
  className?: string;
  copy: TripperBlogFormDict["destinations"];
  locale: string;
  onChange: (destinations: BlogDestination[]) => void;
  value: BlogDestination[];
}

/** The places a post is about: they put it on its author's map. */
export function BlogDestinationsField({ className, copy, locale, onChange, value }: BlogDestinationsFieldProps) {
  const [place, setPlace] = useState({ city: "", countryCode: "" });
  const [message, setMessage] = useState("");

  function handleAdd() {
    const { city, countryCode } = place;
    if (!countryCode) {
      setMessage(copy.pickCountry);
      return;
    }
    const result = addBlogDestination(value, { city: city.trim(), countryCode });
    if (!result.ok) {
      setMessage(copy[result.reason]);
      return;
    }
    onChange(result.destinations);
    setPlace({ city: "", countryCode });
    setMessage("");
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    handleAdd();
  }

  return (
    <div
      aria-labelledby="blog-destinations-label"
      className={cn("flex flex-col gap-3", className)}
      data-component="BlogDestinationsField"
      role="group"
    >
      <div>
        <p className={formLabelClass} id="blog-destinations-label">
          {copy.label}
        </p>
        <p className="mt-1 text-xs text-neutral-600">{copy.hint}</p>
      </div>
      <ProfilePlaceFields
        city={place.city}
        copy={copy}
        countryCode={place.countryCode}
        idPrefix="blog-destination"
        locale={locale}
        onChange={(next) => {
          setPlace(next);
          setMessage("");
        }}
        onKeyDown={handleKeyDown}
        pickCountryHint={copy.pickCountry}
        size="default"
      />
      <Button className="self-end text-sm" onClick={handleAdd} size="md" type="button" variant="secondary">
        {copy.add}
        <Plus aria-hidden />
      </Button>
      <p aria-live="polite" className="text-sm text-neutral-700 empty:hidden">
        {message}
      </p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((destination) => {
            const { city, countryCode } = destination;
            const country = countryLabel(countryCode, locale);
            const name = city ? `${city}, ${country}` : country;
            return (
              <li
                className="flex min-h-8 max-w-full items-center gap-1 rounded-full border border-gray-200 bg-ground pl-3 text-xs text-ink"
                key={`${countryCode}-${city ?? ""}`}
              >
                <span className="min-w-0 break-words" suppressHydrationWarning>
                  {name}
                </span>
                <button
                  aria-label={`${copy.remove}: ${name}`}
                  className={cn(
                    "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500",
                    "hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                  )}
                  onClick={() => {
                    onChange(value.filter((other) => other !== destination));
                    setMessage("");
                  }}
                  suppressHydrationWarning
                  type="button"
                >
                  <X aria-hidden className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
