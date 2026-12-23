import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { TripperProfileEditorShell } from "@/components/app/dashboard/tripper/profile-editor/TripperProfileEditorShell";
import { authOptions } from "@/lib/auth";
import { TRIPPER_PROFILE_EDITOR_OPEN } from "@/lib/constants/TRIPPER_PROFILE_EDITOR_OPEN";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { getTripperPublishedBlogs } from "@/lib/db/tripper-queries";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { prisma } from "@/lib/prisma";
import { getProfileDraft } from "@/lib/tripper-profile/drafts.server";
import type { TripperProfileStoryOption } from "@/types/tripper";

export const generateMetadata = dashboardPageMetadata("/dashboard/tripper/profile");

/** Upper bound of published posts offered in the story picker. */
const STORY_OPTIONS_LIMIT = 60;

export default async function TripperProfileEditorPage(props: {
  params: Promise<{ locale: string }>;
}) {
  if (!TRIPPER_PROFILE_EDITOR_OPEN) notFound();

  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) redirect(pathForLocale(locale, "/login"));

  const [dict, initial, user, blogs] = await Promise.all([
    getDictionary(locale),
    getProfileDraft(userId),
    prisma.user.findUnique({ select: { tripperSlug: true }, where: { id: userId } }),
    getTripperPublishedBlogs(userId, STORY_OPTIONS_LIMIT, locale),
  ]);
  if (!initial) notFound();

  const stories: TripperProfileStoryOption[] = blogs.map((blog) => ({
    category: blog.category,
    href: blog.href,
    id: blog.id,
    imageUrl: blog.image,
    title: blog.title,
  }));

  return (
    <TripperProfileEditorShell
      copy={dict.tripperProfileEditor}
      editorialStories={[]}
      initial={initial}
      locale={locale}
      slug={user?.tripperSlug ?? ""}
      stories={stories}
      userId={userId}
    />
  );
}
