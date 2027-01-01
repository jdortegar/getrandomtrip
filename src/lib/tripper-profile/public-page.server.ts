import { cache } from "react";
import { cachePublicRead } from "@/lib/cache/publicContent";
import { TRIPPER_PROFILE_MAX_FEATURED_STORIES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { TRAVELER_TYPE_SLUGS } from "@/lib/data/traveler-types";
import type { Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { normalizeUploadUrl } from "@/lib/media/upload-url";
import { prisma } from "@/lib/prisma";
import { seedProfileContent } from "@/lib/tripper-profile/content";
import { getPublishedProfile } from "@/lib/tripper-profile/reviews.server";
import { getEditorialStories, getTripperStories } from "@/lib/tripper-profile/stories.server";
import { PROFILE_TEXTS } from "@/lib/tripper-profile/texts";
import { offeredTravelerTypes, toProfileView } from "@/lib/tripper-profile/view";
import type { TripperProfile, TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileContent, TripperProfileView } from "@/types/tripperProfile";

/** Randomtrip's photo, for an account that never uploaded a cover. */
const DEFAULT_COVER = "/images/brand-book/van-overlook.jpg";

export type ProfileRatings = Partial<Record<TripperProfileTravelerType, string>>;

interface PublicProfile {
  editorialStories: TripperProfileStoryOption[];
  journeyHrefs: Record<TripperProfileTravelerType, string>;
  /** Types with an active experience; the rest are sold as Randomtrip. */
  offeredTypes: TripperProfileTravelerType[];
  ratings: ProfileRatings;
  stories: TripperProfileStoryOption[];
  view: TripperProfileView;
}

/**
 * The page of a Tripper who has no published profile yet, from what their
 * account already shows in public. It is never stored: changing the avatar
 * deletes its file, so a stored copy would lose its photo.
 */
function accountProfile(tripper: TripperProfile, stories: TripperProfileStoryOption[]): TripperProfileContent {
  const content = seedProfileContent({
    availableTypes: [],
    bio: tripper.bio ?? null,
    destinations: tripper.destinations ?? [],
    locale: null,
    location: tripper.location ?? null,
    name: tripper.name,
    nickname: null,
  });
  content.cover.url = normalizeUploadUrl(tripper.heroImage) || DEFAULT_COVER;
  content.portrait.url = normalizeUploadUrl(tripper.avatarUrl) ?? "";
  content.featuredStoryIds = stories.slice(0, TRIPPER_PROFILE_MAX_FEATURED_STORIES).map(({ id }) => id);
  return content;
}

const readPublishedProfile = cachePublicRead("tripper-published-profile", getPublishedProfile);

const readRatings = cachePublicRead("tripper-profile-ratings", async (tripperId: string) => {
  const rows = await prisma.review.groupBy({
    _avg: { rating: true },
    by: ["tripType"],
    where: { isApproved: true, isPublic: true, tripperId },
  });
  return rows.map(({ _avg, tripType }) => ({ average: _avg.rating, type: tripType?.toLowerCase() }));
});

/** Average of the approved, public reviews of each travel type, e.g. "4.7". A type without reviews has none. */
export async function getProfileRatings(tripperId: string): Promise<ProfileRatings> {
  try {
    const averages = new Map((await readRatings(tripperId)).map(({ average, type }) => [type, average]));
    return Object.fromEntries(
      TRAVELER_TYPE_SLUGS.flatMap((type) => {
        const average = averages.get(type);
        return average ? [[type, average.toFixed(1)]] : [];
      }),
    );
  } catch (error) {
    console.error("[tripper-profile] could not load the ratings:", error);
    return {};
  }
}

/** The published profile in the visitor's language; the page and its metadata share one read per request. */
export const getPublicProfileContent = cache(async (tripper: TripperProfile, locale: Locale) => {
  const [published, stories] = await Promise.all([
    readPublishedProfile(tripper.id),
    getTripperStories(tripper.id, locale),
  ]);
  const content = published ?? accountProfile(tripper, stories);
  const view = toProfileView(content, locale, PROFILE_TEXTS[locale].viewLabels);
  // The description says the Tripper chose the photo.
  if (content.cover.url === DEFAULT_COVER) view.identity.coverAlt = "";
  return { stories, view };
});

/** Everything `/trippers/[slug]` shows about an active Tripper. */
export async function getPublicProfile(tripper: TripperProfile, locale: Locale): Promise<PublicProfile> {
  const [{ stories, view }, editorialStories, ratings] = await Promise.all([
    getPublicProfileContent(tripper, locale),
    getEditorialStories(locale),
    getProfileRatings(tripper.id),
  ]);
  const query = new URLSearchParams({ tripper: tripper.tripperSlug ?? "" });
  return {
    editorialStories,
    // The landing uses base prices for what the Tripper does not offer, and keeps their credit.
    journeyHrefs: Object.fromEntries(
      TRAVELER_TYPE_SLUGS.map((type) => [type, pathForLocale(locale, `/experiences/by-type/${type}?${query}`)]),
    ) as PublicProfile["journeyHrefs"],
    offeredTypes: offeredTravelerTypes(tripper.availableTypes),
    ratings,
    stories,
    view,
  };
}
