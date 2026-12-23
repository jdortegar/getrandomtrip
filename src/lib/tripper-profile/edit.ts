import { TRIPPER_PROFILE_MAX_AFFINITIES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import type { Locale } from "@/lib/i18n/config";
import { normalizeWords } from "@/lib/tripper-profile/suggestions";
import type { TripperProfileAffinity } from "@/types/tripper";
import type {
  LocalizedText,
  TripperProfileAffinityChoice,
  TripperProfileContent,
} from "@/types/tripperProfile";

export function setText(text: LocalizedText, locale: Locale, value: string): LocalizedText {
  return { ...text, [locale]: value };
}

/** Affinity names in both languages, to recognize one from the list when it is typed. */
export type AffinityNames = Record<Locale, Record<TripperProfileAffinity, string>>;

export type AddAffinityResult =
  | { affinities: TripperProfileAffinityChoice[]; ok: true }
  | { ok: false; reason: "duplicate" | "empty" | "full" };

const isListed = (key: TripperProfileAffinity) => (affinity: TripperProfileAffinityChoice) =>
  affinity.kind === "listed" && affinity.key === key;

/** Picks an affinity from the list, or removes it. Null when three are already chosen. */
export function toggleListedAffinity(
  chosen: TripperProfileAffinityChoice[],
  key: TripperProfileAffinity,
): TripperProfileAffinityChoice[] | null {
  if (chosen.some(isListed(key))) return chosen.filter((affinity) => !isListed(key)(affinity));
  if (chosen.length >= TRIPPER_PROFILE_MAX_AFFINITIES) return null;
  return [...chosen, { key, kind: "listed" }];
}

/**
 * Adds what the Tripper typed. If it names one from the list, that one is
 * chosen, so it comes already translated.
 */
export function addTypedAffinity(
  chosen: TripperProfileAffinityChoice[],
  typed: string,
  locale: Locale,
  names: AffinityNames,
): AddAffinityResult {
  const value = typed.trim().replace(/\s+/g, " ");
  if (!value) return { ok: false, reason: "empty" };

  const wanted = normalizeWords(value);
  const listed = Object.values(names).flatMap((list) =>
    (Object.keys(list) as TripperProfileAffinity[]).filter((key) => normalizeWords(list[key]) === wanted),
  )[0];
  const isDuplicate = chosen.some((affinity) =>
    affinity.kind === "listed"
      ? affinity.key === listed
      : Object.values(affinity.label).some((label) => normalizeWords(label) === wanted),
  );
  if (isDuplicate) return { ok: false, reason: "duplicate" };
  if (chosen.length >= TRIPPER_PROFILE_MAX_AFFINITIES) return { ok: false, reason: "full" };
  return {
    affinities: [
      ...chosen,
      listed
        ? { key: listed, kind: "listed" }
        : { kind: "custom", label: setText({ en: "", es: "" }, locale, value) },
    ],
    ok: true,
  };
}

/** Changes one item of a list by its id. */
export function patchById<Item extends { id: string }>(
  items: Item[],
  id: string,
  patch: Partial<Item>,
): Item[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

/** Everything the Tripper wrote about themselves, to suggest affinities from. */
export function profileProse({ bio, headline, sourceLocale }: TripperProfileContent): string {
  return [bio.title, bio.lead, bio.body, bio.more, headline].map((text) => text[sourceLocale]).join(" ");
}

/** Value of a text field, with the original as a guide while its translation is empty. */
export function localizedInput(text: LocalizedText, textLocale: Locale, sourceLocale: Locale) {
  return {
    placeholder: textLocale === sourceLocale ? undefined : text[sourceLocale] || undefined,
    value: text[textLocale],
  };
}
