"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminBookingCommission } from "@/lib/admin/types";

export type CostsSubmitResult =
  | { ok: true }
  | { ok: false; error: string; fields?: string[] | Record<string, string> };

/** Loads and updates a booking's admin-only costs and computed commissions. */
export function useBookingCosts(tripId: string) {
  const [commission, setCommission] = useState<AdminBookingCommission | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const url = `/api/admin/trip-requests/${encodeURIComponent(tripId)}/costs`;

  useEffect(() => {
    let active = true;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("costs_load_failed");
        const data = (await res.json()) as { commission: AdminBookingCommission | null };
        if (active) setCommission(data.commission);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [url, attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const submit = useCallback(
    async (body: Record<string, unknown>): Promise<CostsSubmitResult> => {
      try {
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await res.json().catch(() => ({}))) as {
          commission?: AdminBookingCommission;
          error?: string;
          fields?: string[] | Record<string, string>;
        };
        if (!res.ok || !data.commission) {
          return { ok: false, error: data.error ?? (res.status === 403 ? "forbidden" : "save_failed"), fields: data.fields };
        }
        setCommission(data.commission);
        return { ok: true };
      } catch {
        return { ok: false, error: "save_failed" };
      }
    },
    [url],
  );

  return { commission, loading, loadFailed, reload, submit };
}
