import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { TripperProfileEditorShell } from "@/components/app/dashboard/tripper/profile-editor/TripperProfileEditorShell";
import { authOptions } from "@/lib/auth";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { getProfileEditorData } from "@/lib/tripper-profile/editor-data.server";

export const generateMetadata = dashboardPageMetadata("/dashboard/tripper/profile");

export default async function TripperProfileEditorPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) redirect(pathForLocale(locale, "/login"));

  const [dict, data] = await Promise.all([getDictionary(locale), getProfileEditorData(userId, locale)]);
  if (!data) notFound();

  return (
    <TripperProfileEditorShell
      copy={dict.tripperProfileEditor}
      editorialStories={data.editorialStories}
      initial={data.initial}
      locale={locale}
      offeredTypes={data.offeredTypes}
      slug={data.slug}
      stories={data.stories}
      userId={userId}
    />
  );
}
