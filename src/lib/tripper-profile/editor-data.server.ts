import type { Locale } from "@/lib/i18n/config";
import { activeExperiencesOf } from "@/lib/pricing/tripper-price-overrides.server";
import { prisma } from "@/lib/prisma";
import { getProfileDraft } from "@/lib/tripper-profile/drafts.server";
import { getEditorialStories, getTripperStories } from "@/lib/tripper-profile/stories.server";
import { offeredTravelerTypes } from "@/lib/tripper-profile/view";
import type { TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileDraftResponse } from "@/types/tripperProfile";

interface ProfileEditorData {
  /** Randomtrip's picks, which the page shows while the profile features no stories. */
  editorialStories: TripperProfileStoryOption[];
  initial: TripperProfileDraftResponse;
  isTripper: boolean;
  /** Name of the account, which can differ from the one on the profile. */
  name: string;
  /** Types with an active experience; the page signs the others as Randomtrip. */
  offeredTypes: TripperProfileTravelerType[];
  slug: string;
  stories: TripperProfileStoryOption[];
}

/**
 * Everything the profile editor needs about one person; null if there is no
 * such account. It checks no permission: the page decides who may ask.
 */
export async function getProfileEditorData(userId: string, locale: Locale): Promise<ProfileEditorData | null> {
  const [initial, user, stories, editorialStories, experiences] = await Promise.all([
    getProfileDraft(userId),
    prisma.user.findUnique({ select: { name: true, roles: true, tripperSlug: true }, where: { id: userId } }),
    getTripperStories(userId, locale),
    getEditorialStories(locale),
    activeExperiencesOf(userId),
  ]);
  if (!initial || !user) return null;
  return {
    editorialStories,
    initial,
    isTripper: user.roles.includes("TRIPPER"),
    name: user.name,
    offeredTypes: offeredTravelerTypes(experiences.flatMap(({ type }) => type)),
    slug: user.tripperSlug ?? "",
    stories,
  };
}
