import { describe, expect, it } from "vitest";
import { buildAdminNavTabs } from "@/components/app/dashboard/config/adminNav";
import { buildTravelerNavTabs } from "@/components/app/dashboard/config/travelerNav";
import { buildTripperNavTabs } from "@/components/app/dashboard/config/tripperNav";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const PROFILE = "/dashboard/tripper/profile";

describe("the Tripper's profile tab", () => {
  it.each([
    ["es", es, PROFILE, "Mi Perfil"],
    ["en", en, `/en${PROFILE}`, "My Profile"],
  ] as const)("is next to settings in the Tripper dashboard (%s)", (locale, dict, href, label) => {
    const tabs = buildTripperNavTabs(dict.tripperDashboard.quickActions, locale);
    expect(tabs.slice(-2).map((tab) => [tab.label, tab.href])).toEqual([
      [label, href],
      [dict.tripperDashboard.quickActions.settings, href.replace("profile", "settings")],
    ]);
  });

  it("is not in the traveler or admin dashboards", () => {
    const others = [
      ...buildTravelerNavTabs(es.travelerDashboard.nav, "es"),
      ...buildAdminNavTabs(es.adminDashboard.nav, "es"),
    ];
    expect(others.map((tab) => tab.href)).not.toContain(PROFILE);
  });
});
