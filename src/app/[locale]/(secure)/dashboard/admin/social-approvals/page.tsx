import Section from "@/components/layout/Section";
import { InstagramImportForm } from "@/components/app/admin/social-approvals/InstagramImportForm";
import { SlackDeliveryRecoveryForm } from "@/components/app/admin/social-approvals/SlackDeliveryRecoveryForm";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";
import { slackRecoveryOrigin } from "@/lib/social-approvals/slackRecoveryOrigin";
export const generateMetadata = dashboardPageMetadata(
  "/dashboard/admin/social-approvals",
);
export default async function SocialApprovalsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return (
    <Section className="py-10!">
      <div className="flex flex-col gap-8 rt-container text-left">
        <InstagramImportForm copy={dict.socialImport} />
        {slackRecoveryOrigin() && (
          <SlackDeliveryRecoveryForm copy={dict.socialImport.slackRecovery} />
        )}
      </div>
    </Section>
  );
}
