import type { Locale } from "@/lib/i18n/config";
import type { LocalizedText, TripperProfileContent } from "@/types/tripperProfile";

/** One text to translate, as it was when the translation was asked for. */
export interface ProfileTextToTranslate {
  path: string;
  source: string;
  translation: string;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "es" ? "en" : "es";
}

/** Every text of a profile that exists in both languages, with a stable name. */
function localizedTexts(content: TripperProfileContent): [string, LocalizedText][] {
  return [
    ["headline", content.headline],
    ["bio.title", content.bio.title],
    ["bio.lead", content.bio.lead],
    ["bio.body", content.bio.body],
    ["bio.more", content.bio.more],
    ...content.affinities.flatMap((affinity, index): [string, LocalizedText][] =>
      affinity.kind === "custom" ? [[`affinities.${index}.label`, affinity.label]] : [],
    ),
    ...content.mediaItems.map((item): [string, LocalizedText] => [`mediaItems.${item.id}.title`, item.title]),
    ...content.gallery.map((item): [string, LocalizedText] => [`gallery.${item.id}.caption`, item.caption]),
  ];
}

/** What the Tripper wrote and still needs a translation, or everything they wrote. */
export function collectProfileTexts(
  content: TripperProfileContent,
  scope: "all" | "missing",
): ProfileTextToTranslate[] {
  const source = content.sourceLocale;
  const target = otherLocale(source);
  return localizedTexts(content)
    .filter(([, text]) => text[source].trim() && (scope === "all" || !text[target].trim()))
    .map(([path, text]) => ({ path, source: text[source], translation: text[target] }));
}

/**
 * Puts each translation in its text. Skips the ones the Tripper changed while
 * the translation was on its way.
 */
export function applyProfileTranslation(
  content: TripperProfileContent,
  texts: ProfileTextToTranslate[],
  translated: string[],
): TripperProfileContent {
  const next = structuredClone(content);
  const source = next.sourceLocale;
  const target = otherLocale(source);
  const byPath = new Map(localizedTexts(next));
  texts.forEach((asked, index) => {
    const text = byPath.get(asked.path);
    const result = translated[index]?.trim();
    if (!text || !result) return;
    if (text[source] !== asked.source || text[target] !== asked.translation) return;
    text[target] = result;
  });
  return next;
}

/**
 * Changes the language the Tripper writes in. A text that only existed in the
 * other language moves with it, so nothing they wrote disappears from view.
 */
export function changeSourceLocale(
  content: TripperProfileContent,
  sourceLocale: Locale,
): TripperProfileContent {
  if (content.sourceLocale === sourceLocale) return content;
  const next = structuredClone(content);
  const previous = next.sourceLocale;
  next.sourceLocale = sourceLocale;
  for (const [, text] of localizedTexts(next)) {
    if (text[sourceLocale].trim()) continue;
    text[sourceLocale] = text[previous];
    text[previous] = "";
  }
  return next;
}
