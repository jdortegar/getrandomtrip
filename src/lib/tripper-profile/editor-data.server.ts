import { getTripperPublishedBlogs } from "@/lib/db/tripper-queries";
import type { Locale } from "@/lib/i18n/config";
import { prisma } from "@/lib/prisma";
import { getProfileDraft } from "@/lib/tripper-profile/drafts.server";
import type { TripperProfileStoryOption } from "@/types/tripper";
import type { TripperProfileDraftResponse } from "@/types/tripperProfile";

/** Upper bound of published posts offered in the story picker. */
const STORY_OPTIONS_LIMIT = 60;

interface ProfileEditorData {
  initial: TripperProfileDraftResponse;
  isTripper: boolean;
  /** Name of the account, which can differ from the one on the profile. */
  name: string;
  slug: string;
  stories: TripperProfileStoryOption[];
}

/**
 * Everything the profile editor needs about one person; null if there is no
 * such account. It checks no permission: the page decides who may ask.
 */
export async function getProfileEditorData(userId: string, locale: Locale): Promise<ProfileEditorData | null> {
  const [initial, user, blogs] = await Promise.all([
    getProfileDraft(userId),
    prisma.user.findUnique({ select: { name: true, roles: true, tripperSlug: true }, where: { id: userId } }),
    getTripperPublishedBlogs(userId, STORY_OPTIONS_LIMIT, locale),
  ]);
  if (!initial || !user) return null;
  return {
    initial,
    isTripper: user.roles.includes("TRIPPER"),
    name: user.name,
    slug: user.tripperSlug ?? "",
    stories: blogs.map((blog) => ({
      category: blog.category,
      href: blog.href,
      id: blog.id,
      imageUrl: blog.image,
      title: blog.title,
    })),
  };
}
