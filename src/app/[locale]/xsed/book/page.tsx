import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { countryToTimezone } from "@/lib/xsed/country-tz";
import { isLocalWindowOpen } from "@/lib/xsed/window";
import { getCurrentXsedDrop } from "@/lib/data/xsed";
import { isXsedWindowEnforcementEnabled } from "@/lib/siteSettings";
import { XsedUnavailablePage } from "@/components/app/xsed/XsedUnavailablePage";
import { XsedBookClient } from "@/components/app/xsed/XsedBookClient";
import { staticPageMetadata } from "@/lib/seo/pageMetadata";

export const generateMetadata = staticPageMetadata("xsedBook");

type Props = {
  params: Promise<{ locale?: string }>;
};

export default async function XsedBookPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const normalizedLocale = hasLocale(rawLocale) ? rawLocale : "es";
  const dict = await getDictionary(normalizedLocale);

  // ── Server gate ────────────────────────────────────────────────────────────
  // Netlify CDN injects x-country with the ISO alpha-2 country code of the
  // request's IP. We map it to a timezone and check if it's Sunday 18:00–22:00
  // local time. If not, we render the unavailable page — same URL, no redirect,
  // nothing to bypass via URL manipulation.
  const [reqHeaders, session, windowEnforcementEnabled] = await Promise.all([
    headers(),
    getServerSession(authOptions),
    isXsedWindowEnforcementEnabled(),
  ]);
  const isAdmin = session?.user ? hasRoleAccess(session.user, "admin") : false;
  const country = reqHeaders.get("x-country") ?? "";
  const tz = countryToTimezone(country) ?? "America/Argentina/Buenos_Aires";
  const bypassWindow =
    isAdmin ||
    process.env.XSED_BYPASS_WINDOW === "true" ||
    !windowEnforcementEnabled;
  const windowOpen = bypassWindow || isLocalWindowOpen(tz);

  if (!windowOpen) {
    return <XsedUnavailablePage />;
  }

  const currentDrop = await getCurrentXsedDrop();

  return (
    <XsedBookClient
      book={dict.xsedBook}
      detailsStepLabels={dict.journey.detailsStep}
      excuseLabels={dict.journey.mainContent}
      excuseTab={dict.journey.contentTabs.find((tab) => tab.id === "excuse")!}
      experienceId={currentDrop?.id}
      localizedExcuses={dict.journey.excuses}
      localizedRefineOptions={dict.journey.refineDetailOptions}
      locale={normalizedLocale}
      userBadgeLabels={dict.journey.userBadge}
    />
  );
}
