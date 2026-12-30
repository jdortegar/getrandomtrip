import { interleavePostsByAuthor } from "@/lib/blog/interleavePostsByAuthor";
import { listPublished } from "@/lib/blog/blogRepository";
import { TRIPPER_PROFILE_MAX_FEATURED_STORIES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { getTripperPublishedBlogs } from "@/lib/db/tripper-queries";
import type { Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { TripperProfileStoryOption } from "@/types/tripper";

/** Upper bound of a Tripper's own posts offered in the picker and looked up on their page. */
const OWN_STORIES_LIMIT = 60;
/** Recent posts read so the picks can come from different authors. */
const EDITORIAL_POOL = 30;

/** The Tripper's own published posts, newest first. */
export async function getTripperStories(userId: string, locale: Locale): Promise<TripperProfileStoryOption[]> {
  const blogs = await getTripperPublishedBlogs(userId, OWN_STORIES_LIMIT, locale);
  return blogs.map(({ category, destinations, href, id, image, title }) => ({
    category,
    destinations,
    href: pathForLocale(locale, href),
    id,
    imageUrl: image,
    title,
  }));
}

/** Randomtrip's picks for a profile without featured stories: recent posts by different authors, signed by them. */
export async function getEditorialStories(locale: Locale): Promise<TripperProfileStoryOption[]> {
  try {
    const posts = await listPublished(locale, { requireCover: true, take: EDITORIAL_POOL });
    return interleavePostsByAuthor(posts, (post) => post.author.id)
      .slice(0, TRIPPER_PROFILE_MAX_FEATURED_STORIES)
      .map((post) => ({
        author: post.author.name,
        category: post.tags[0] ?? "",
        href: pathForLocale(locale, `/blog/${post.slug}`),
        id: post.id,
        imageUrl: post.coverUrl ?? "",
        title: post.title,
      }));
  } catch (error) {
    console.error("[tripper-profile] could not load the editorial stories:", error);
    return [];
  }
}
