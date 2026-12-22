import {
  TRIPPER_PROFILE_BIO_MIN_LENGTH,
  TRIPPER_PROFILE_HEADLINE_MIN_LENGTH,
  TRIPPER_PROFILE_NAME_MIN_LENGTH,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { TRAVELER_TYPE_SLUGS } from "@/lib/data/traveler-types";
import { resolveCountryCode } from "@/lib/geo/countryNameToCode";
import { DEFAULT_LOCALE, hasLocale, type Locale } from "@/lib/i18n/config";
import type {
  LocalizedText,
  TripperProfileContent,
  TripperProfileIssue,
  TripperProfileStoredPlace,
} from "@/types/tripperProfile";

const emptyText = (): LocalizedText => ({ en: "", es: "" });
const emptyImage = () => ({ url: "", x: 50, y: 50 });

export function buildEmptyProfileContent(sourceLocale: Locale): TripperProfileContent {
  return {
    affinities: [],
    archetype: null,
    bio: { body: emptyText(), lead: emptyText(), more: emptyText(), title: emptyText() },
    city: "",
    countryCode: "",
    cover: emptyImage(),
    featuredStoryIds: [],
    gallery: [],
    headline: emptyText(),
    linkedinUrl: "",
    mediaItems: [],
    name: "",
    places: [],
    portrait: emptyImage(),
    sourceLocale,
    travelTypes: TRAVELER_TYPE_SLUGS.map((type) => ({ imageUrl: "", isSelected: false, type })),
    websiteUrl: "",
  };
}

/** Text in `locale`, or the original when it has no translation. */
export function getLocalizedText(
  text: LocalizedText,
  locale: Locale,
  sourceLocale: Locale,
): string {
  return text[locale].trim() ? text[locale] : text[sourceLocale];
}

/** Account fields a first draft starts from. */
export interface ProfileSeedUser {
  availableTypes: string[];
  avatarUrl: string | null;
  bio: string | null;
  destinations: string[];
  heroImage: string | null;
  locale: string | null;
  location: string | null;
  name: string;
  nickname: string | null;
  /** JSON column: [{ network, handle }]. */
  socialLinks: unknown;
}

/** Settings accept either a full LinkedIn URL or just the username. */
function linkedinUrlFrom(socialLinks: unknown): string {
  const links = Array.isArray(socialLinks) ? socialLinks : [];
  const handle: unknown = links.find((link) => link?.network === "linkedin")?.handle;
  if (typeof handle !== "string") return "";
  if (/^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(handle)) return handle;
  const username = handle.replace(/^@/, "");
  return /^[\w-]+$/.test(username) ? `https://www.linkedin.com/in/${username}` : "";
}

/**
 * First draft of someone who never saved one, so they do not start from a
 * blank profile. Long texts are kept whole: the limits flag them on save.
 */
export function seedProfileContent(user: ProfileSeedUser): TripperProfileContent {
  const sourceLocale = user.locale && hasLocale(user.locale) ? user.locale : DEFAULT_LOCALE;
  const content = buildEmptyProfileContent(sourceLocale);
  const countryCodes = new Set(
    user.destinations.map(resolveCountryCode).filter((code): code is string => !!code),
  );

  content.bio.body[sourceLocale] = user.bio ?? "";
  content.city = user.location ?? "";
  content.cover.url = user.heroImage ?? "";
  content.linkedinUrl = linkedinUrlFrom(user.socialLinks);
  content.name = user.nickname || user.name;
  content.places = [...countryCodes].map(
    (countryCode): TripperProfileStoredPlace => ({
      city: "",
      coordinates: null,
      countryCode,
      id: `place-${countryCode}`,
      isLocalExpert: false,
    }),
  );
  content.portrait.url = user.avatarUrl ?? "";
  for (const card of content.travelTypes) {
    card.isSelected = user.availableTypes.includes(card.type);
  }
  return content;
}

/** What is still missing before the profile can be submitted; empty when it is ready. */
export function findMissingProfileFields(content: TripperProfileContent): TripperProfileIssue[] {
  const issues: TripperProfileIssue[] = [];
  const locale = content.sourceLocale;

  function needText(path: string, value: string, min = 1) {
    const { length } = value.trim();
    if (length === 0) issues.push({ code: "required", path });
    else if (length < min) issues.push({ code: "too_short", path });
  }
  function need(path: string, isPresent: boolean) {
    if (!isPresent) issues.push({ code: "required", path });
  }

  needText("name", content.name, TRIPPER_PROFILE_NAME_MIN_LENGTH);
  needText("countryCode", content.countryCode);
  needText("city", content.city);
  needText(`headline.${locale}`, content.headline[locale], TRIPPER_PROFILE_HEADLINE_MIN_LENGTH);
  needText("portrait.url", content.portrait.url);
  needText("cover.url", content.cover.url);
  need("archetype", content.archetype !== null);
  need("travelTypes", content.travelTypes.some((card) => card.isSelected));
  needText(`bio.title.${locale}`, content.bio.title[locale]);
  needText(`bio.body.${locale}`, content.bio.body[locale], TRIPPER_PROFILE_BIO_MIN_LENGTH);
  need("affinities", content.affinities.length > 0);
  content.affinities.forEach((affinity, index) => {
    if (affinity.kind === "custom") needText(`affinities.${index}.label.${locale}`, affinity.label[locale]);
  });
  content.mediaItems.forEach((item, index) => {
    if (!item.isVisible) return;
    needText(`mediaItems.${index}.title.${locale}`, item.title[locale]);
    needText(`mediaItems.${index}.url`, item.url);
  });
  return issues;
}
