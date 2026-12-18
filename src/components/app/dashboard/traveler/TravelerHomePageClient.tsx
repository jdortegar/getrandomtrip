"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DashboardStatsGrid,
  UnpaidTripsAlert,
  type DashboardStats,
} from "@/components/app/dashboard";
import { DashboardSkeleton } from "@/components/app/dashboard/DashboardSkeleton";
import { UpcomingTripsList } from "@/components/app/dashboard/traveler/UpcomingTripsList";
import { TopUpDueAlert } from "@/components/app/dashboard/TopUpDueAlert";
import { TopUpPaymentModal } from "@/components/app/dashboard/traveler/TopUpPaymentModal";
import type { StripePaymentForm } from "@/components/app/checkout/StripePaymentForm";
import type { DashboardCopy } from "@/components/app/dashboard/types";
import type { CurrencyDict } from "@/lib/types/dictionary";
import { DashboardRoleToast } from "@/components/common/DashboardRoleToast";
import {
  getPayments,
  getTrips,
  isTripAwaitingPayment,
  isUpcomingTrip,
  type Payment,
  type Trip,
} from "@/lib/utils/trips";

interface TravelerHomePageClientProps {
  copy: DashboardCopy;
  currencyCopy: CurrencyDict;
  eyebrow: string;
  heading: string;
  locale: string;
  /** Stripe form copy for the top-up modal (`journey.checkout.payment*`). */
  paymentCopy: Parameters<typeof StripePaymentForm>[0]["copy"];
  roleToast: string;
}

function computeDashboardStats(
  mappedTrips: Trip[],
  allPayments: Payment[],
): DashboardStats {
  const completed = mappedTrips.filter((t) => t.status === "COMPLETED").length;
  const upcoming = mappedTrips.filter((t) => isUpcomingTrip(t)).length;
  const totalSpent = allPayments
    .filter((p) => p.status === "APPROVED" || p.status === "COMPLETED")
    .reduce((sum, p) => sum + p.amount, 0);
  const ratingsTrips = mappedTrips.filter((t) => t.customerRating);
  const avgRating =
    ratingsTrips.length > 0
      ? ratingsTrips.reduce((sum, t) => sum + (t.customerRating || 0), 0) /
        ratingsTrips.length
      : 0;

  return {
    averageRating: avgRating,
    completedTrips: completed,
    totalSpent,
    totalTrips: mappedTrips.length,
    upcomingTrips: upcoming,
  };
}

export function TravelerHomePageClient({
  copy,
  currencyCopy,
  eyebrow,
  heading,
  locale,
  paymentCopy,
  roleToast,
}: TravelerHomePageClientProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [payingTrip, setPayingTrip] = useState<Trip | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    averageRating: 0,
    completedTrips: 0,
    totalSpent: 0,
    totalTrips: 0,
    upcomingTrips: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboardData() {
      try {
        setLoading(true);
        const mappedTrips = await getTrips();
        if (cancelled) return;
        setTrips(mappedTrips);

        const allPayments = await getPayments();
        if (cancelled) return;
        setPayments(allPayments);
        setStats(computeDashboardStats(mappedTrips, allPayments));
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchDashboardData();
    return () => {
      cancelled = true;
    };
  }, []);

  const unpaidTrips = useMemo(
    () => trips.filter(isTripAwaitingPayment),
    [trips],
  );

  const handleTripDelete = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/trips/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error === "trip_paid" ? "trip_paid" : "Trip delete failed");
      }
      setTrips((prev) => {
        const next = prev.filter((t) => t.id !== id);
        setStats(computeDashboardStats(next, payments));
        return next;
      });
    },
    [payments],
  );

  return (
    <>
      <DashboardRoleToast message={roleToast} />
      {loading ? (
        <DashboardSkeleton
          variant="home"
          data-component="TravelerHomePageClient"
        />
      ) : (
        <div
          className="space-y-10 py-10"
          data-component="TravelerHomePageClient"
        >
          <section>
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                {eyebrow}
              </p>
              <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
                {heading}
              </h2>
            </div>
            <DashboardStatsGrid copy={copy} stats={stats} />
          </section>

          <TopUpDueAlert
            copy={copy.topUpDue}
            locale={locale}
            onPay={setPayingTrip}
            trips={trips}
          />

          <UnpaidTripsAlert
            copy={copy}
            locale={locale}
            onDelete={handleTripDelete}
            trips={unpaidTrips}
          />

          <UpcomingTripsList copy={copy} locale={locale} trips={trips} />
        </div>
      )}
      <TopUpPaymentModal
        copy={copy.topUpDue}
        currencyCopy={currencyCopy}
        locale={locale}
        onClose={() => setPayingTrip(null)}
        onPaid={() =>
          setTrips((prev) => prev.map((t) => (t.id === payingTrip?.id ? { ...t, myTopUp: undefined } : t)))
        }
        paymentCopy={paymentCopy}
        topUp={payingTrip?.myTopUp ?? null}
      />
    </>
  );
}
