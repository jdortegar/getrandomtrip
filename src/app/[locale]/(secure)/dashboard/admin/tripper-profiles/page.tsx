import { notFound } from "next/navigation";
import { TripperProfileQueue } from "@/components/app/admin/tripper-profiles/TripperProfileQueue";
import Section from "@/components/layout/Section";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { listWaitingProfiles } from "@/lib/tripper-profile/review-queue.server";

export const generateMetadata = dashboardPageMetadata("/dashboard/admin/tripper-profiles");

export default async function AdminTripperProfilesPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  // The layout redirects too, but a layout does not protect the page's own data.
  if (!(await requireAdmin()).ok) notFound();
  const [dict, profiles] = await Promise.all([getDictionary(locale), listWaitingProfiles()]);

  return (
    <Section className="py-10!">
      <div className="rt-container text-left">
        <TripperProfileQueue
          copy={dict.tripperProfileReview.queue}
          locale={locale}
          profiles={profiles}
        />
      </div>
    </Section>
  );
}
