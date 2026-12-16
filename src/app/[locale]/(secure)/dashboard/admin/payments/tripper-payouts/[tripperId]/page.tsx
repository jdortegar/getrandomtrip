import { CommissionPayoutDetailClient } from "@/components/app/admin/commission-payouts/CommissionPayoutDetailClient";
import Section from "@/components/layout/Section";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const generateMetadata = dashboardPageMetadata("/dashboard/admin/payments/tripper-payouts");

export default async function AdminTripperPayoutDetailPage(props: {
  params: Promise<{ locale: string; tripperId: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const dict = await getDictionary(locale);

  return (
    <Section className="py-10!">
      <div className="rt-container text-left">
        <CommissionPayoutDetailClient
          copy={dict.adminPages.commissionPayouts}
          locale={locale}
          tripperId={params.tripperId}
        />
      </div>
    </Section>
  );
}
