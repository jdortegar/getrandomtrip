import { CommissionPayoutsListClient } from "@/components/app/admin/commission-payouts/CommissionPayoutsListClient";
import Section from "@/components/layout/Section";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const generateMetadata = dashboardPageMetadata("/dashboard/admin/payments/tripper-payouts");

export default async function AdminTripperPayoutsPage(props: { params: Promise<{ locale: string }> }) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const dict = await getDictionary(locale);

  return (
    <Section className="py-10!">
      <div className="rt-container text-left">
        <CommissionPayoutsListClient copy={dict.adminPages.commissionPayouts} locale={locale} />
      </div>
    </Section>
  );
}
