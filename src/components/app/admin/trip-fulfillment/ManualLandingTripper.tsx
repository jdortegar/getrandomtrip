"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { AdminCommissionFreeze } from "@/lib/admin/types";
import { formatPercent } from "@/lib/helpers/formatAmounts";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { AdminManualLandingDict } from "@/lib/types/dictionary";

interface TripperOption {
  id: string;
  name: string;
  tripperSlug: string | null;
  /** Fraction (0.15 = 15%). */
  rate: number;
}
interface LandingState {
  state: "can_set" | "can_correct" | "locked" | "frozen_at_payment" | "commission_paid" | "not_eligible";
  trippers: TripperOption[];
}

const ERRORS: Record<string, keyof AdminManualLandingDict["errors"]> = {
  not_paid: "notPaid",
  collecting: "collecting",
  frozen_at_payment: "frozenAtPayment",
  costs_final: "costsFinal",
  commission_paid: "commissionPaid",
  tripper_not_found: "tripperNotFound",
  conflict: "conflict",
  forbidden: "forbidden",
};

interface ManualLandingTripperProps {
  copy: AdminManualLandingDict;
  /** Null for a booking paid before the commission system. */
  freeze: AdminCommissionFreeze | null;
  locale: string;
  /** Called after any change, so the page reloads the record. */
  onChanged?: () => void;
  tripId: string;
}

/**
 * Admin-only: sets, corrects or removes the Landing Tripper of a booking paid
 * before the commission system, and shows when the record was made by hand.
 * Renders nothing for a record frozen at payment.
 */
export function ManualLandingTripper({ copy, freeze, locale, onChanged, tripId }: ManualLandingTripperProps) {
  const idPrefix = useId();
  const base = `/api/admin/trip-requests/${encodeURIComponent(tripId)}/landing-tripper`;
  const [data, setData] = useState<LandingState | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<TripperOption | "remove" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refundsPending, setRefundsPending] = useState(false);
  const [refundRetryFailed, setRefundRetryFailed] = useState(false);
  // Set synchronously, so a double click cannot start a second request before React re-renders.
  const inFlight = useRef(false);
  const manual = freeze?.manual ?? null;

  useEffect(() => {
    if (freeze && !manual) return; // frozen at payment: nothing to offer
    let active = true;
    fetch(base, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("load_failed");
        const body = (await res.json()) as LandingState;
        if (active) {
          setData(body);
          setLoadFailed(false);
        }
      })
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, [base, freeze, manual, attempt]);

  if (freeze && !manual) return null;

  async function call(url: string, init: RequestInit, onOk?: (body: { refundsConfirmed?: boolean }) => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
      const body = (await res.json().catch(() => ({}))) as { error?: string; refundsConfirmed?: boolean };
      if (!res.ok) {
        const key = ERRORS[body.error ?? ""] ?? (res.status === 403 ? "forbidden" : "saveFailed");
        setError(copy.errors[key]);
        return;
      }
      onOk?.(body);
    } catch {
      setError(copy.errors.saveFailed);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const save = (tripperId: string | null) =>
    call(base, { method: "PUT", body: JSON.stringify({ tripperId }) }, (body) => {
      setChosen(null);
      setPicking(false);
      setQuery("");
      setRefundsPending(body.refundsConfirmed === false);
      setAttempt((n) => n + 1);
      onChanged?.();
    });
  const retryRefunds = () =>
    call(`${base}/refunds`, { method: "POST" }, (body) => {
      setRefundRetryFailed(body.refundsConfirmed === false);
      if (body.refundsConfirmed) onChanged?.();
    });

  const needle = query.trim().toLowerCase();
  const options = (data?.trippers ?? []).filter(
    (t) => !needle || t.name.toLowerCase().includes(needle) || (t.tripperSlug ?? "").toLowerCase().includes(needle),
  );
  const date = manual ? new Date(manual.at).toLocaleDateString(locale, { dateStyle: "medium" }) : "";
  const editable = data?.state === "can_set" || data?.state === "can_correct";
  const unconfirmed = Boolean(freeze?.refundsUnconfirmed);

  return (
    <div className="border-neutral-200 border-t mt-4 pt-4" data-component="ManualLandingTripper">
      <h3 className="font-semibold text-base text-ink">{copy.title}</h3>
      {!manual ? <p className="mt-1 text-neutral-500 text-sm">{copy.description}</p> : null}
      {manual ? (
        <p className="mt-1 text-neutral-700 text-sm">
          {manual.byName
            ? interpolateTemplate(copy.setBy, { date, name: manual.byName })
            : interpolateTemplate(copy.setByNoName, { date })}
        </p>
      ) : null}
      {manual && freeze?.stripeFee.status === "UNSUPPORTED_CURRENCY" ? (
        <p className="mt-2 text-neutral-700 text-sm">{copy.feeByHand}</p>
      ) : null}
      {unconfirmed ? (
        <div className="mt-2">
          <p className="text-amber-800 text-sm" role="alert">{copy.refundsUnconfirmed}</p>
          <Button aria-busy={busy} className={cn("gap-2 mt-2 w-full", "sm:w-auto")} disabled={busy} onClick={retryRefunds} size="sm" type="button" variant="secondary">
            {busy ? <Loader2 aria-hidden className="animate-spin h-4 w-4" /> : null}
            {busy ? copy.retrying : copy.retryRefunds}
          </Button>
          {refundRetryFailed ? <p className="mt-1 text-red-700 text-sm" role="alert">{copy.refundsStillUnconfirmed}</p> : null}
        </div>
      ) : null}

      {!data && !loadFailed ? <p className="mt-2 text-neutral-500 text-sm" role="status">{copy.loading}</p> : null}
      {loadFailed && !data ? (
        <div className="mt-2">
          <p className="text-red-700 text-sm" role="alert">{copy.loadFailed}</p>
          <Button className="mt-2" onClick={() => setAttempt((n) => n + 1)} size="sm" type="button" variant="secondary">{copy.retry}</Button>
        </div>
      ) : null}
      {data?.state === "not_eligible" ? <p className="mt-2 text-neutral-700 text-sm">{copy.notEligible}</p> : null}
      {data?.state === "locked" ? <p className="mt-2 text-neutral-700 text-sm">{copy.lockedHint}</p> : null}
      {data?.state === "commission_paid" ? <p className="mt-2 text-neutral-700 text-sm" role="note">{copy.paidHint}</p> : null}

      {editable && !chosen && !picking ? (
        <div className={cn("flex flex-col gap-3 mt-3", "sm:flex-row")}>
          <Button className={cn("w-full", "sm:w-auto")} onClick={() => setPicking(true)} size="sm" type="button" variant="secondary">
            {data.state === "can_set" ? copy.setButton : copy.changeButton}
          </Button>
          {data.state === "can_correct" && freeze?.landing ? (
            <Button className={cn("w-full", "sm:w-auto")} onClick={() => setChosen("remove")} size="sm" type="button" variant="secondary">
              {copy.removeButton}
            </Button>
          ) : null}
        </div>
      ) : null}

      {editable && picking && !chosen ? (
        <div className="mt-3">
          <label className="font-medium text-neutral-700 text-sm" htmlFor={`${idPrefix}-search`}>{copy.searchLabel}</label>
          <input
            autoComplete="off"
            className="bg-white border border-neutral-300 min-w-0 mt-1 px-3 py-2 rounded-md text-base text-ink w-full"
            id={`${idPrefix}-search`}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            type="search"
            value={query}
          />
          <ul className="border border-neutral-200 max-h-56 mt-2 overflow-y-auto rounded-md">
            {options.length === 0 ? <li className="p-3 text-neutral-500 text-sm">{copy.noResults}</li> : null}
            {options.map((t) => (
              <li className={cn("border-b border-neutral-100", "last:border-b-0")} key={t.id}>
                <button
                  className={cn("[overflow-wrap:anywhere] min-h-11 px-3 py-2 text-ink text-left text-sm w-full", "hover:bg-neutral-50")}
                  onClick={() => setChosen(t)}
                  type="button"
                >
                  {t.name}
                  {t.tripperSlug ? <span className="text-neutral-500"> · {t.tripperSlug}</span> : null}
                </button>
              </li>
            ))}
          </ul>
          <Button className={cn("mt-3 w-full", "sm:w-auto")} onClick={() => { setPicking(false); setQuery(""); }} size="sm" type="button" variant="secondary">
            {copy.cancel}
          </Button>
        </div>
      ) : null}

      {editable && chosen ? (
        <div className="border border-neutral-300 mt-3 p-3 rounded-md" role="alertdialog" aria-label={chosen === "remove" ? copy.confirmRemoveTitle : interpolateTemplate(copy.confirmSetTitle, { name: chosen.name })}>
          <p className="font-medium text-ink text-sm">
            {chosen === "remove" ? copy.confirmRemoveTitle : interpolateTemplate(copy.confirmSetTitle, { name: chosen.name })}
          </p>
          <p className="mt-1 text-neutral-700 text-sm">
            {chosen === "remove" ? copy.confirmRemoveBody : interpolateTemplate(copy.confirmSetBody, { name: chosen.name, rate: formatPercent(chosen.rate, locale) })}
          </p>
          <div className={cn("flex flex-col gap-3 mt-3", "sm:flex-row")}>
            <Button aria-busy={busy} className={cn("gap-2 w-full", "sm:w-auto")} disabled={busy} onClick={() => save(chosen === "remove" ? null : chosen.id)} size="sm" type="button">
              {busy ? <Loader2 aria-hidden className="animate-spin h-4 w-4" /> : null}
              {busy ? copy.saving : copy.confirm}
            </Button>
            <Button className={cn("w-full", "sm:w-auto")} disabled={busy} onClick={() => setChosen(null)} size="sm" type="button" variant="secondary">
              {copy.cancel}
            </Button>
          </div>
        </div>
      ) : null}
      <div aria-live="polite" className="min-h-5 mt-2">
        {error ? <p className="text-red-700 text-sm" role="alert">{error}</p> : null}
        {!error && refundsPending && !unconfirmed ? <p className="text-amber-800 text-sm">{copy.refundsUnconfirmed}</p> : null}
      </div>
    </div>
  );
}
