import { z } from "zod";
import { TRIPPER_PROFILE_ARCHETYPES } from "@/lib/constants/TRIPPER_PROFILE_ARCHETYPES";
import {
  TRIPPER_PROFILE_MAX_AFFINITIES,
  TRIPPER_PROFILE_MAX_FEATURED_STORIES,
  TRIPPER_PROFILE_MAX_GALLERY_ITEMS,
  TRIPPER_PROFILE_MAX_MEDIA_ITEMS,
  TRIPPER_PROFILE_MAX_PLACES,
  TRIPPER_PROFILE_MAX_URL_LENGTH,
  TRIPPER_PROFILE_TEXT_LIMITS as LIMITS,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { TRAVELER_TYPE_SLUGS } from "@/lib/data/traveler-types";
import { ISO_COUNTRY_CODES } from "@/lib/geo/countryOptions";
import {
  TRIPPER_PROFILE_AFFINITIES,
  TRIPPER_PROFILE_MEDIA_PROVIDERS,
  isValidMediaUrl,
} from "@/lib/helpers/tripperProfileEditor";
import { LOCALES } from "@/lib/i18n/config";
import { isProfileUploadUrl } from "@/lib/tripper-profile/media-urls";
import type { TripperProfileContent, TripperProfileIssue } from "@/types/tripperProfile";

interface ProfileValidationContext {
  /** Images this account or its draft already had, such as a Google photo. */
  knownImageUrls: string[];
  ownerId: string;
}

const itemId = z.string().regex(/^[\w-]{1,64}$/);
const localizedText = (max: number) =>
  z.object({ en: z.string().max(max), es: z.string().max(max) });

function isUnique(values: string[]): boolean {
  return new Set(values).size === values.length;
}

function isHttpsUrl(value: string, isAllowedHost: (host: string) => boolean = () => true): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && isAllowedHost(url.hostname);
  } catch {
    return false;
  }
}

const isLinkedinHost = (host: string) => host === "linkedin.com" || host.endsWith(".linkedin.com");

function buildSchema({ knownImageUrls, ownerId }: ProfileValidationContext) {
  // Every address may be empty: a draft can be saved half done.
  const url = (isValid: (value: string) => boolean) =>
    z
      .string()
      .max(TRIPPER_PROFILE_MAX_URL_LENGTH)
      .refine((value) => value === "" || isValid(value));
  const isImage = (value: string) =>
    knownImageUrls.includes(value) || isProfileUploadUrl(value, ownerId, "image");
  const isVideo = (value: string) => isProfileUploadUrl(value, ownerId, "video");
  const countryCode = z.string().refine((code) => ISO_COUNTRY_CODES.includes(code));
  const framedImage = z.object({
    url: url(isImage),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
  });

  return z.object({
    affinities: z
      .array(
        z.discriminatedUnion("kind", [
          z.object({ key: z.enum(TRIPPER_PROFILE_AFFINITIES), kind: z.literal("listed") }),
          z.object({ kind: z.literal("custom"), label: localizedText(LIMITS.customAffinity) }),
        ]),
      )
      .max(TRIPPER_PROFILE_MAX_AFFINITIES)
      .refine((list) => isUnique(list.map((affinity) => JSON.stringify(affinity).toLowerCase()))),
    archetype: z.enum(TRIPPER_PROFILE_ARCHETYPES).nullable(),
    bio: z.object({
      body: localizedText(LIMITS.bioBody),
      lead: localizedText(LIMITS.bioLead),
      more: localizedText(LIMITS.bioMore),
      title: localizedText(LIMITS.bioTitle),
    }),
    city: z.string().max(LIMITS.city),
    countryCode: z.literal("").or(countryCode),
    cover: framedImage,
    featuredStoryIds: z.array(itemId).max(TRIPPER_PROFILE_MAX_FEATURED_STORIES).refine(isUnique),
    gallery: z
      .array(
        z
          .object({
            caption: localizedText(LIMITS.galleryCaption),
            id: itemId,
            kind: z.enum(["photo", "video"]),
            url: z.string(),
          })
          .refine((item) => (item.kind === "photo" ? isImage(item.url) : isVideo(item.url)), {
            path: ["url"],
          }),
      )
      .max(TRIPPER_PROFILE_MAX_GALLERY_ITEMS)
      .refine((items) => isUnique(items.map((item) => item.id))),
    headline: localizedText(LIMITS.headline),
    linkedinUrl: url((value) => isHttpsUrl(value, isLinkedinHost)),
    mediaItems: z
      .array(
        z
          .object({
            id: itemId,
            isVisible: z.boolean(),
            posterUrl: url(isImage),
            provider: z.enum(TRIPPER_PROFILE_MEDIA_PROVIDERS),
            title: localizedText(LIMITS.mediaTitle),
            url: z.string().max(TRIPPER_PROFILE_MAX_URL_LENGTH),
          })
          .refine(
            ({ provider, url: link }) =>
              link === "" || (provider === "upload" ? isVideo(link) : isValidMediaUrl(provider, link)),
            { path: ["url"] },
          ),
      )
      .max(TRIPPER_PROFILE_MAX_MEDIA_ITEMS)
      .refine((items) => isUnique(items.map((item) => item.id))),
    name: z.string().max(LIMITS.name),
    places: z
      .array(
        z.object({
          city: z.string().max(LIMITS.city),
          coordinates: z
            .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
            .nullable(),
          countryCode,
          id: itemId,
          isLocalExpert: z.boolean(),
        }),
      )
      .max(TRIPPER_PROFILE_MAX_PLACES)
      .refine((places) => isUnique(places.map((place) => place.id))),
    portrait: framedImage,
    sourceLocale: z.enum(LOCALES),
    travelTypes: z
      .array(
        z.object({
          imageUrl: url(isImage),
          isSelected: z.boolean(),
          type: z.enum(TRAVELER_TYPE_SLUGS),
        }),
      )
      .refine((cards) => isUnique(cards.map((card) => card.type))),
    websiteUrl: url((value) => isHttpsUrl(value)),
  }) satisfies z.ZodType<TripperProfileContent>;
}

function toIssue(issue: z.core.$ZodIssue): TripperProfileIssue {
  const path = issue.path.join(".");
  if (issue.code === "too_big" && issue.origin === "string") return { code: "too_long", path };
  if (issue.code === "too_big" && issue.origin === "array") return { code: "too_many", path };
  return { code: "invalid", path };
}

export type ProfileParseResult =
  | { content: TripperProfileContent; ok: true }
  | { issues: TripperProfileIssue[]; ok: false };

/**
 * Checks a draft sent by a browser: shape, text limits and where every image,
 * video and link points. Required fields are not checked here, because a draft
 * can be saved half done; see `findMissingProfileFields`.
 */
export function parseProfileContent(
  value: unknown,
  context: ProfileValidationContext,
): ProfileParseResult {
  const result = buildSchema(context).safeParse(value);
  if (result.success) return { content: result.data, ok: true };
  return { issues: result.error.issues.map(toIssue), ok: false };
}

/** Every image a stored draft uses, so saving it again is never refused. */
export function imageUrlsIn(content: TripperProfileContent): string[] {
  return [
    content.cover.url,
    content.portrait.url,
    ...content.gallery.filter((item) => item.kind === "photo").map((item) => item.url),
    ...content.mediaItems.map((item) => item.posterUrl),
    ...content.travelTypes.map((card) => card.imageUrl),
  ].filter(Boolean);
}
