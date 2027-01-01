import { cachePublicRead, refreshPublicContent } from "@/lib/cache/publicContent";
import { prisma } from "@/lib/prisma";
import { getXsedCampaignWeek } from "@/lib/xsed/campaign";

const SITE_SETTINGS_ID = "global";

/**
 * Singleton row (fixed id "global"). Lazily created with defaults on first
 * read — no seed/migration step needed.
 */
export async function getSiteSettings() {
  const existing = await prisma.siteSetting.findUnique({
    where: { id: SITE_SETTINGS_ID },
  });
  if (existing) return existing;

  return prisma.siteSetting.upsert({
    where: { id: SITE_SETTINGS_ID },
    update: {},
    create: { id: SITE_SETTINGS_ID },
  });
}

/** Same row for public pages and the proxy's maintenance check, which runs on every page request. */
const readPublicSiteSettings = cachePublicRead("site-settings", getSiteSettings);

export async function isGateEnabled(): Promise<boolean> {
  const settings = await readPublicSiteSettings();
  return settings.gateEnabled;
}

/** Live read: it decides whether the booking page sells. */
export async function isXsedWindowEnforcementEnabled(): Promise<boolean> {
  const settings = await getSiteSettings();
  return settings.xsedWindowEnforcementEnabled;
}

export async function getXsedCampaignCounter(now = new Date()) {
  const settings = await readPublicSiteSettings();
  const startDate = settings.xsedCampaignStartDate.toISOString().slice(0, 10);
  return { startDate, weekNumber: getXsedCampaignWeek(startDate, now) };
}

export interface SiteSettingsPatch {
  gateEnabled?: boolean;
  xsedCampaignStartDate?: Date;
  xsedWindowEnforcementEnabled?: boolean;
}

/** Partial update of the singleton settings row — only the provided keys change. */
export async function updateSiteSettings(patch: SiteSettingsPatch) {
  const settings = await prisma.siteSetting.upsert({
    where: { id: SITE_SETTINGS_ID },
    update: patch,
    create: { id: SITE_SETTINGS_ID, ...patch },
  });
  refreshPublicContent();
  return settings;
}
