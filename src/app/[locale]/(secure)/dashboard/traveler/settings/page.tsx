import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUserProfileMe } from "@/lib/db/user-queries";
import Section from "@/components/layout/Section";
import { AccountSettingsPanel } from "@/components/app/account/AccountSettingsPanel";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasLocale } from "@/lib/i18n/config";
import { dashboardPageMetadata } from "@/lib/dashboard/pageMetadata";

export const generateMetadata = dashboardPageMetadata("/dashboard/traveler/settings");

export default async function TravelerSettingsPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const dict = await getDictionary(locale);
  const copy = dict.travelerDashboard.settingsProfile;

  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  const initialProfile = email ? await getUserProfileMe(email) : null;

  return (
    <Section className="py-10!" variant="ground">
      <div className="rt-container text-left">
        <div className="space-y-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {copy.eyebrow}
            </p>
            <h1 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
              {copy.heading}
            </h1>
          </div>
          <AccountSettingsPanel initialProfile={initialProfile} role="traveler" />
        </div>
      </div>
    </Section>
  );
}
