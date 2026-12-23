"use client";

import type { Locale } from "@/lib/i18n/config";
import { suggestArchetypes } from "@/lib/tripper-profile/suggestions";
import { PROFILE_TEXTS } from "@/lib/tripper-profile/texts";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import type { TripperProfileArchetype, TripperProfileContent } from "@/types/tripperProfile";

interface ArchetypePickerProps {
  content: TripperProfileContent;
  copy: TripperProfileEditorDict["identity"]["archetype"];
  locale: Locale;
  onChange: (archetype: TripperProfileArchetype) => void;
}

/** One phrase out of the three that the bio suggests. */
export function ArchetypePicker({ content, copy, locale, onChange }: ArchetypePickerProps) {
  const { archetype, bio, sourceLocale } = content;
  const text = [bio.title, bio.lead, bio.body, bio.more].map((part) => part[sourceLocale]).join(" ");
  const options = suggestArchetypes(text, sourceLocale, archetype);
  const labels = PROFILE_TEXTS[locale].viewLabels.archetypes;

  return (
    <fieldset
      aria-describedby="profile-archetype-hint"
      className="flex flex-col gap-3 focus-visible:outline-none"
      data-component="ArchetypePicker"
      id="profile-archetype"
      tabIndex={-1}
    >
      <legend className="mb-1 text-base font-bold text-ink">{copy.label}</legend>
      <p className="text-xs text-neutral-500" id="profile-archetype-hint">
        {options.length > 0 ? copy.hint : copy.empty}
      </p>
      <div className={cn("grid grid-cols-1 gap-3", "sm:grid-cols-3")}>
        {options.map((option) => (
          <label
            className={cn(
              "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
              option === archetype
                ? "border-primary bg-primary/5 text-primary"
                : "border-gray-300 bg-white text-ink hover:border-primary",
            )}
            key={option}
          >
            <input
              checked={option === archetype}
              className="h-5 w-5 shrink-0 accent-primary"
              name="profile-archetype"
              onChange={() => onChange(option)}
              type="radio"
            />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
