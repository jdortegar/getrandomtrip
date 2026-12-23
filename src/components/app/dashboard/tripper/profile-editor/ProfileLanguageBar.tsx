"use client";

import { Languages, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { otherLocale } from "@/lib/tripper-profile/translation";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";

interface ProfileLanguageBarProps {
  copy: TripperProfileEditorDict["language"];
  isTranslating: boolean;
  onSourceChange: (locale: Locale) => void;
  onTextLocaleChange: (locale: Locale) => void;
  onTranslate: (scope: "all" | "missing") => void;
  sourceLocale: Locale;
  textLocale: Locale;
}

/** Which language the texts below are in, and the translation into the other one. */
export function ProfileLanguageBar({
  copy,
  isTranslating,
  onSourceChange,
  onTextLocaleChange,
  onTranslate,
  sourceLocale,
  textLocale,
}: ProfileLanguageBarProps) {
  return (
    <section
      className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200"
      data-component="ProfileLanguageBar"
    >
      <div className={cn("flex flex-col gap-4", "sm:flex-row sm:items-center sm:justify-between")}>
        <div aria-label={copy.tabs} className="flex flex-wrap gap-2" role="group">
          {[sourceLocale, otherLocale(sourceLocale)].map((locale) => (
            <button
              aria-pressed={locale === textLocale}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-sm transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                locale === textLocale
                  ? "border-primary bg-primary/5 font-medium text-primary"
                  : "border-gray-300 text-neutral-700 hover:border-primary",
              )}
              key={locale}
              onClick={() => onTextLocaleChange(locale)}
              type="button"
            >
              {interpolateTemplate(locale === sourceLocale ? copy.original : copy.translation, {
                language: copy.languages[locale],
              })}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          {copy.sourceLabel}
          <select
            className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 text-ink"
            disabled={isTranslating}
            onChange={(e) => onSourceChange(e.target.value as Locale)}
            value={sourceLocale}
          >
            {LOCALES.map((locale) => (
              <option key={locale} value={locale}>
                {copy.languages[locale]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-neutral-500">{copy.hint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          aria-busy={isTranslating || undefined}
          disabled={isTranslating}
          onClick={() => onTranslate("missing")}
          size="sm"
          type="button"
          variant="secondary"
        >
          {isTranslating ? <Loader2 aria-hidden className="animate-spin" /> : <Languages aria-hidden />}
          {isTranslating ? copy.translating : copy.translate}
        </Button>
        <button
          className="min-h-11 text-sm text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          disabled={isTranslating}
          onClick={() => onTranslate("all")}
          type="button"
        >
          {copy.translateAgain}
        </button>
      </div>
    </section>
  );
}
