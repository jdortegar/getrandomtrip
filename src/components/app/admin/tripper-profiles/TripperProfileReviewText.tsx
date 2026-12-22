import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { LocalizedText } from "@/types/tripperProfile";

interface TripperProfileReviewTextProps {
  copy: Pick<TripperProfileReviewDict, "missingTranslation" | "none">;
  label: string;
  sourceLocale: Locale;
  text: LocalizedText;
}

/** One text in both languages, the original first. */
export function TripperProfileReviewText({
  copy,
  label,
  sourceLocale,
  text,
}: TripperProfileReviewTextProps) {
  const locales: Locale[] = sourceLocale === "es" ? ["es", "en"] : ["en", "es"];

  return (
    <div className="flex flex-col gap-2" data-component="TripperProfileReviewText">
      <h3 className="text-sm font-semibold text-ink">{label}</h3>
      {text[sourceLocale].trim() ? (
        <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {locales.map((locale) => (
            <div key={locale}>
              <dt className="text-xs font-semibold uppercase text-neutral-600">{locale}</dt>
              {text[locale].trim() ? (
                <dd className="break-words whitespace-pre-line text-base text-ink" lang={locale}>
                  {text[locale]}
                </dd>
              ) : (
                <dd className="text-sm text-neutral-600">{copy.missingTranslation}</dd>
              )}
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-neutral-600">{copy.none}</p>
      )}
    </div>
  );
}
