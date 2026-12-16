import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import esCopy from "@/dictionaries/es.json";
import { TripperStatsGrid } from "../TripperStatsGrid";

const stats = {
  totalBookings: 4,
  payableCommissionUsd: 210,
  averageRating: 4.5,
  activeExperiences: 2,
  totalClients: 3,
  conversionRate: 20,
};

describe("TripperStatsGrid", () => {
  it("does not show an invented growth figure", () => {
    const html = renderToStaticMarkup(
      <TripperStatsGrid
        copy={esCopy.tripperDashboard.stats}
        metricsCopy={esCopy.tripperDashboard.keyMetrics}
        stats={stats}
      />,
    );
    expect(html).not.toContain("12.5");
    expect(html).toContain("20%");
    expect(html).toContain("$210.00");
  });
});
