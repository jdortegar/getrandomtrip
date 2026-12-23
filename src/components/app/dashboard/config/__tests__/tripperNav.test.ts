import { describe, expect, it } from "vitest";
import { buildAdminNavTabs } from "@/components/app/dashboard/config/adminNav";
import { buildTravelerNavTabs } from "@/components/app/dashboard/config/travelerNav";
import { buildTripperNavTabs } from "@/components/app/dashboard/config/tripperNav";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const PROFILE = "/dashboard/tripper/profile";

const SETTINGS = "/dashboard/tripper/settings";

describe("the Tripper's profile tab", () => {
  it.each([
    ["es", es, "", "Mi Perfil"],
    ["en", en, "/en", "My Profile"],
  ] as const)("replaces settings in the Tripper dashboard (%s)", (locale, dict, prefix, label) => {
    const tabs = buildTripperNavTabs(dict.tripperDashboard.quickActions, locale);
    expect(tabs.at(-1)).toMatchObject({ href: `${prefix}${PROFILE}`, label });
    expect(tabs.map((tab) => tab.href)).not.toContain(`${prefix}${SETTINGS}`);
  });

  it("is not in the traveler or admin dashboards", () => {
    const others = [
      ...buildTravelerNavTabs(es.travelerDashboard.nav, "es"),
      ...buildAdminNavTabs(es.adminDashboard.nav, "es"),
    ];
    expect(others.map((tab) => tab.href)).not.toContain(PROFILE);
  });
});
