"use client";

import { useEffect, useState } from "react";
import type { CheckoutResultSummary } from "@/lib/types/CheckoutResult";

type FreeBookingStatus = "missing" | "checking" | "success" | "error";

/** Reads a free booking's server-side summary by trip id. The confirmation is
 * already committed when the buyer arrives, so no polling is needed. */
export function useVerifiedFreeBooking(tripId: string | null) {
  const [attempt, setAttempt] = useState(0);
  const key = `${tripId ?? ""}:${attempt}`;
  const [result, setResult] = useState<{
    key: string;
    status: "success" | "error";
    data: CheckoutResultSummary | null;
  } | null>(null);

  useEffect(() => {
    if (!tripId) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/stripe/trip-summary?tripId=${encodeURIComponent(tripId)}`);
        if (!response.ok) throw new Error("Booking summary unavailable");
        const data: CheckoutResultSummary = await response.json();
        const booked =
          data.payment?.status === "APPROVED" &&
          ["CONFIRMED", "REVEALED", "COMPLETED"].includes(data.trip?.status);
        if (!cancelled) setResult({ key, status: booked ? "success" : "error", data: booked ? data : null });
      } catch {
        if (!cancelled) setResult({ key, status: "error", data: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, tripId]);

  const current = result?.key === key ? result : null;
  const status: FreeBookingStatus = !tripId ? "missing" : (current?.status ?? "checking");
  return {
    data: current?.data ?? null,
    isChecking: status === "checking",
    retry: () => setAttempt((value) => value + 1),
    status,
  };
}
