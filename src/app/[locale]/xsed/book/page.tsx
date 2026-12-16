import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { visitorTimezoneFromHeaders } from "@/lib/geo/visitorTimezone";
import { isLocalWindowOpen } from "@/lib/xsed/window";
import { getCurrentXsedDrop } from "@/lib/data/xsed";
import { isXsedWindowEnforcementEnabled } from "@/lib/siteSettings";
import { XsedUnavailablePage } from "@/components/app/xsed/XsedUnavailablePage";
import { XsedBookClient } from "@/components/app/xsed/XsedBookClient";
import {
  readAttributionSlug,
  resolveLiveAttribution,
} from "@/lib/tripper/attribution-server";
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
  // XSED is on sale in every country, in each visitor's own Sunday 18:00–22:00.
  // Netlify's geo headers (IP-based) give the visitor's zone, or at least their
  // country's primary zone. Outside the window we render the unavailable page —
  // same URL, no redirect, nothing to bypass via URL manipulation.
  const [reqHeaders, session, windowEnforcementEnabled] = await Promise.all([
    headers(),
    getServerSession(authOptions),
    isXsedWindowEnforcementEnabled(),
  ]);
  const isAdmin = session?.user ? hasRoleAccess(session.user, "admin") : false;
  const tz = visitorTimezoneFromHeaders(reqHeaders);
  const bypassWindow =
    isAdmin ||
    process.env.XSED_BYPASS_WINDOW === "true" ||
    !windowEnforcementEnabled;
  const windowOpen = bypassWindow || isLocalWindowOpen(tz);

  if (!windowOpen) {
    return <XsedUnavailablePage />;
  }

  const [currentDrop, landingSlug] = await Promise.all([
    getCurrentXsedDrop(),
    readAttributionSlug(),
  ]);
  const landing = await resolveLiveAttribution(landingSlug);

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
      tripperSlug={landing && landingSlug ? landingSlug : undefined}
      userBadgeLabels={dict.journey.userBadge}
    />
  );
}
