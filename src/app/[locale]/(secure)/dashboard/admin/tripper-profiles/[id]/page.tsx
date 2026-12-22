import Link from "next/link";
import { notFound } from "next/navigation";
import { TripperProfileReviewActions } from "@/components/app/admin/tripper-profiles/TripperProfileReviewActions";
import { TripperProfileReviewContent } from "@/components/app/admin/tripper-profiles/TripperProfileReviewContent";
import Section from "@/components/layout/Section";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { getSubmittedProfile } from "@/lib/tripper-profile/review-queue.server";

export const generateMetadata = dashboardPageMetadata("/dashboard/admin/tripper-profiles");

export default async function AdminTripperProfileReviewPage(props: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  // The layout redirects too, but a layout does not protect the page's own data.
  if (!(await requireAdmin()).ok) notFound();
  const [dict, submitted] = await Promise.all([
    getDictionary(locale),
    getSubmittedProfile(params.id),
  ]);
  if (!submitted) notFound();

  const copy = dict.tripperProfileReview;
  const queueHref = pathForLocale(locale, "/dashboard/admin/tripper-profiles");
  const submittedAt = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(submitted.submittedAt),
  );

  return (
    <Section className="py-10!">
      <div className="rt-container flex flex-col gap-8 text-left">
        <Link className="text-sm text-primary underline underline-offset-4" href={queueHref}>
          {copy.queue.back}
        </Link>
        <div className="flex flex-col gap-2">
          <h2 className="font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
            {submitted.content.name}
          </h2>
          <p className="text-sm text-neutral-600">
            {copy.submittedCopy.replace("{date}", submittedAt)}
          </p>
        </div>
        {submitted.isWaiting ? (
          <TripperProfileReviewActions copy={copy} queueHref={queueHref} versionId={submitted.id} />
        ) : (
          <p className="text-base text-ink" role="status">
            {copy.errors.notWaiting}
          </p>
        )}
        <TripperProfileReviewContent
          affinityLabels={dict.tripperProfileEditor.perspective.affinityOptions}
          content={submitted.content}
          copy={copy}
          locale={locale}
        />
      </div>
    </Section>
  );
}
