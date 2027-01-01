import Link from "next/link";
import { notFound } from "next/navigation";
import { TripperProfileEditorShell } from "@/components/app/dashboard/tripper/profile-editor/TripperProfileEditorShell";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { getProfileEditorData } from "@/lib/tripper-profile/editor-data.server";

export const generateMetadata = dashboardPageMetadata("/dashboard/admin/tripper-profiles");

/** An admin fills or reviews someone's profile, in the same editor the Tripper has. */
export default async function AdminTripperProfilePage(props: {
  params: Promise<{ locale: string; userId: string }>;
}) {
  const { locale: rawLocale, userId } = await props.params;
  const locale = hasLocale(rawLocale) ? rawLocale : "es";
  // The layout redirects too, but a layout does not protect the page's own data.
  if (!(await requireAdmin()).ok) notFound();
  const [dict, data] = await Promise.all([getDictionary(locale), getProfileEditorData(userId, locale)]);
  if (!data) notFound();

  const copy = dict.tripperProfileReview;
  const isWaiting = data.initial.waitingVersionId !== null;
  const backHref = pathForLocale(
    locale,
    isWaiting
      ? "/dashboard/admin/tripper-profiles"
      : `/dashboard/admin/settings/users/${encodeURIComponent(userId)}/edit`,
  );

  return (
    <>
      <div className="rt-container pt-8 text-left">
        <Link className="text-sm text-primary underline underline-offset-4" href={backHref}>
          {isWaiting ? copy.queue.back : copy.backToUser}
        </Link>
      </div>
      <TripperProfileEditorShell
        admin={{ backHref, copy, isTripper: data.isTripper, name: data.name }}
        copy={dict.tripperProfileEditor}
        editorialStories={data.editorialStories}
        initial={data.initial}
        locale={locale}
        offeredTypes={data.offeredTypes}
        slug={data.slug}
        stories={data.stories}
        userId={userId}
      />
    </>
  );
}
