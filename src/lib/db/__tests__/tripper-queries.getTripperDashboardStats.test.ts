import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    experience: { findMany: vi.fn() },
    tripRequest: { count: vi.fn(), findMany: vi.fn() },
  },
}));
vi.mock("@/lib/tripper/tripper-commissions.server", () => ({
  loadTripperCommissions: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { loadTripperCommissions } from "@/lib/tripper/tripper-commissions.server";
import { getTripperDashboardStats } from "../tripper-queries";

describe("getTripperDashboardStats earnings figure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.experience.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
      [],
    );
    (prisma.tripRequest.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
    (loadTripperCommissions as ReturnType<typeof vi.fn>).mockResolvedValue({
      entries: [],
      totals: { payableUsd: 42.5, calculatedUsd: 10 },
    });
  });

  it("reports only the payable commission under the new rules, never gross payments", async () => {
    // A gross payment of 1000 on an owned experience must not turn into revenue.
    (prisma.tripRequest.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
      [
        {
          id: "t1",
          status: "COMPLETED",
          customerRating: 5,
          user: { id: "u1", name: "Ana" },
          payment: {
            amount: 1000,
            status: "APPROVED",
            paidAt: new Date(),
            createdAt: new Date(),
          },
        },
      ],
    );
    const stats = await getTripperDashboardStats("tripper-1");
    expect(stats.payableCommissionUsd).toBe(42.5);
    expect(stats).not.toHaveProperty("monthlyRevenue");
    expect(loadTripperCommissions).toHaveBeenCalledWith("tripper-1");
  });

  it("counts every booking on the earnings list once, owned experience or not", async () => {
    (prisma.tripRequest.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (loadTripperCommissions as ReturnType<typeof vi.fn>).mockResolvedValue({
      entries: [
        { bookingId: "b1", view: "LANDING" },
        { bookingId: "b1", view: "LINKED" },
        { bookingId: "b2", view: "REFERRER" },
        { bookingId: "b3", view: "PRIOR_SYSTEM" },
      ],
      totals: { payableUsd: 0, calculatedUsd: 0 },
    });
    const stats = await getTripperDashboardStats("tripper-1");
    expect(stats.totalBookings).toBe(3);
  });

  it("keeps the other stats as before", async () => {
    (prisma.tripRequest.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
      [
        {
          id: "t1",
          status: "COMPLETED",
          customerRating: 4,
          user: { id: "u1", name: "Ana" },
          payment: null,
        },
        {
          id: "t2",
          status: "CONFIRMED",
          customerRating: null,
          user: { id: "u2", name: "Bo" },
          payment: null,
        },
      ],
    );
    const stats = await getTripperDashboardStats("tripper-1");
    expect(stats).toMatchObject({
      averageRating: 4,
      totalClients: 2,
      conversionRate: 50,
    });
  });
});
