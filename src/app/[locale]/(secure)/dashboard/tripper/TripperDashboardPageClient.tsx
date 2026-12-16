"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useUserStore } from "@/store/slices/userStore";
import Section from "@/components/layout/Section";
import { DashboardRoleToast } from "@/components/common/DashboardRoleToast";
import { TripperDashboardSkeleton } from "@/components/app/dashboard/tripper/TripperDashboardSkeleton";
import { TripperStatsGrid } from "@/components/app/dashboard/tripper/TripperStatsGrid";
import { ReferredTravelersSection } from "@/components/app/tripper/proposals/ReferredTravelersSection";
import { RecentBookingsList } from "@/components/app/dashboard/tripper/RecentBookingsList";
import type { TripperDashboardStats, RecentBooking } from "@/types/tripper";
import { useDictionary, useLocale } from "@/hooks/useDictionary";

const EMPTY_STATS: TripperDashboardStats = {
  totalBookings: 0,
  payableCommissionUsd: 0,
  averageRating: 0,
  activeExperiences: 0,
  totalClients: 0,
  conversionRate: 0,
};

interface TripperDashboardPageClientProps {
  initialStats: TripperDashboardStats | null;
  initialRecentBookings: RecentBooking[];
}

export default function TripperDashboardPageClient({
  initialStats,
  initialRecentBookings,
}: TripperDashboardPageClientProps) {
  const { data: session } = useSession();
  const { user } = useUserStore();
  const copy = useDictionary((d) => d.tripperDashboard);
  const locale = useLocale();
  const journey = useDictionary((d) => d.journey);

  const currentUser = session?.user || user;

  const [stats, setStats] = useState<TripperDashboardStats>(
    initialStats ?? EMPTY_STATS,
  );
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>(
    initialRecentBookings,
  );
  const [loading, setLoading] = useState(!initialStats);

  useEffect(() => {
    if (!currentUser?.id) return;

    let cancelled = false;

    async function fetchDashboardData() {
      try {
        const response = await fetch("/api/tripper/dashboard");
        const data = await response.json();

        if (cancelled) return;

        if (response.ok && data.stats && data.recentBookings) {
          setStats(data.stats);
          setRecentBookings(data.recentBookings);
        } else {
          console.error("Error fetching tripper dashboard data:", data.error);
        }
      } catch (error) {
        console.error("Error fetching tripper dashboard data:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchDashboardData();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  return (
    <Section className="py-10!">
      <div className="rt-container text-left">
        <DashboardRoleToast message={copy.roleToast} />
        {loading ? (
          <TripperDashboardSkeleton />
        ) : (
          <div className="space-y-10">
            <TripperStatsGrid
              stats={stats}
              copy={copy.stats}
              metricsCopy={copy.keyMetrics}
            />
            <RecentBookingsList
              bookings={recentBookings}
              copy={{ ...copy.recentBookings, ...copy.status }}
              locale={locale}
              localizedExcuses={journey.excuses}
              localizedRefineOptions={journey.refineDetailOptions}
            />
            <ReferredTravelersSection />
          </div>
        )}
      </div>
    </Section>
  );
}
