"use client";

import { Banknote } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { AdminPayoutMethod, AdminTripperPayouts } from "@/lib/admin/types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { hasLocale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import {
  defaultSelection,
  formatCents,
  lineKey,
  payoutTotalCents,
  selectionFor,
} from "./payoutSelection";

interface CommissionPayoutDetailClientProps {
  copy: AdminCommissionPayoutsDict;
  locale: string;
  tripperId: string;
}

type Feedback = { kind: "success" | "error"; message: string } | null;

const METHODS: AdminPayoutMethod[] = ["STRIPE", "MERCURY"];
const ERROR_KEYS: Record<string, keyof AdminCommissionPayoutsDict["errors"]> = {
  changed: "changed",
  not_positive: "notPositive",
  invalid_request: "invalid",
  tripper_not_found: "notFound",
  Forbidden: "forbidden",
};

const todayLocal = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const control =
  "mt-1 w-full min-w-0 rounded-md border border-neutral-300 bg-white px-3 py-2 text-base text-ink disabled:bg-neutral-100 disabled:text-neutral-500";

/**
 * Admin: one Tripper's payable commissions and deductions, a form to record a
 * payout, and the payouts recorded before. It only records a transfer already
 * made through Stripe or Mercury; the server recomputes everything and refuses
 * if the total the admin saw is no longer the total.
 */
export function CommissionPayoutDetailClient({ copy, locale, tripperId }: CommissionPayoutDetailClientProps) {
  const idPrefix = useId();
  const [data, setData] = useState<AdminTripperPayouts | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<AdminPayoutMethod>("MERCURY");
  const [reference, setReference] = useState("");
  const [payoutDate, setPayoutDate] = useState(todayLocal);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  // Set synchronously, so a double click cannot start a second request before React re-renders.
  const inFlight = useRef(false);
  const safeLocale = hasLocale(locale) ? locale : "es";

  const fetchDetail = useCallback(async (): Promise<{ detail: AdminTripperPayouts } | { error: string }> => {
    try {
      const res = await fetch(`/api/admin/commission-payouts/${encodeURIComponent(tripperId)}`, { cache: "no-store" });
      if (!res.ok) return { error: res.status === 404 ? copy.detail.notFound : copy.detail.errorLoad };
      return { detail: (await res.json()) as AdminTripperPayouts };
    } catch {
      return { error: copy.detail.errorLoad };
    }
  }, [tripperId, copy.detail.errorLoad, copy.detail.notFound]);

  const apply = useCallback((result: Awaited<ReturnType<typeof fetchDetail>>) => {
    if ("error" in result) {
      setLoadError(result.error);
      return;
    }
    setLoadError(null);
    setData(result.detail);
    setSelected(defaultSelection(result.detail.lines));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchDetail();
      if (!cancelled) apply(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchDetail, apply, attempt]);

  if (!data) {
    return loadError ? (
      <div role="alert">
        <p className="text-sm text-red-600">{loadError}</p>
        <Button className="mt-2" onClick={() => setAttempt((n) => n + 1)} size="sm" type="button" variant="secondary">
          {copy.detail.retry}
        </Button>
      </div>
    ) : (
      <LoadingSpinner />
    );
  }

  const total = payoutTotalCents(data.lines, selected);
  const selectedCount = selectionFor(data.lines, selected).length;
  const hasReference = reference.trim() !== "";
  const canRecord = total > 0 && hasReference && payoutDate !== "";
  const dateText = (iso: string) =>
    new Date(iso).toLocaleDateString(locale.startsWith("en") ? "en-US" : "es-ES", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
      year: "numeric",
    });

  async function record() {
    if (inFlight.current || !data) return;
    inFlight.current = true;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/commission-payouts/${encodeURIComponent(tripperId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: selectionFor(data.lines, selected),
          expectedTotalCents: total,
          method,
          reference: reference.trim(),
          payoutDate,
        }),
      });
      if (res.ok) {
        setReference("");
        setFeedback({ kind: "success", message: copy.success });
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        const key = ERROR_KEYS[body.error ?? ""] ?? "saveFailed";
        setFeedback({ kind: "error", message: copy.errors[key] });
      }
      // Success or not, show what is true now: a refused payout means the figures moved.
      apply(await fetchDetail());
    } catch {
      setFeedback({ kind: "error", message: copy.errors.saveFailed });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      setConfirming(false);
    }
  }

  const stat = (label: string, cents: number, strong = false) => (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">{label}</p>
      <p className={`mt-1 font-barlow-condensed leading-none text-ink ${strong ? "text-4xl font-bold" : "text-3xl font-semibold"}`}>
        {formatCents(cents, locale)}
      </p>
    </div>
  );

  return (
    <div className="space-y-8 text-left" data-component="CommissionPayoutDetailClient">
      <div>
        <Link
          className="text-[13px] font-semibold uppercase tracking-[0.04em] text-primary hover:text-primary/80"
          href={pathForLocale(safeLocale, "/dashboard/admin/payments/tripper-payouts")}
        >
          ← {copy.backToList}
        </Link>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
        <h2 className="mt-1.5 break-words font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
          {data.tripper.name}
        </h2>
        <p className="mt-1 break-all text-sm text-neutral-700">{data.tripper.email}</p>
        <p className="mt-2 text-sm text-neutral-700">{copy.description}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stat(copy.detail.summary.payable, data.payableCents)}
        {stat(copy.detail.summary.deductions, data.deductionsCents)}
        {stat(copy.detail.summary.balance, data.balanceCents, true)}
      </div>

      <section>
        <h3 className="mb-3 text-xl font-semibold text-ink">{copy.detail.linesTitle}</h3>
        {data.lines.length === 0 ? (
          <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-ink">{copy.detail.linesEmpty}</p>
        ) : (
          <ul className="space-y-3">
            {data.lines.map((line) => {
              const key = lineKey(line);
              const id = `${idPrefix}-${key}`;
              return (
                <li className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" key={key}>
                  <div className="flex items-start gap-3">
                    <input
                      checked={line.required || selected.has(key)}
                      className="mt-1 h-5 w-5 shrink-0 accent-primary"
                      disabled={line.required || submitting}
                      id={id}
                      onChange={(e) =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(key);
                          else next.delete(key);
                          return next;
                        })
                      }
                      type="checkbox"
                    />
                    <label className="min-w-0 flex-1 text-sm text-ink" htmlFor={id}>
                      <span className="block font-semibold">
                        {copy.detail.columns.booking} #{line.tripRequestId.slice(-6)} · {copy.detail.role[line.role]}
                      </span>
                      <span className="block text-neutral-700">
                        {copy.detail.kind[line.kind]}
                        {line.required ? ` · ${copy.detail.required}` : ""}
                      </span>
                    </label>
                    <p className="shrink-0 font-barlow-condensed text-2xl font-bold leading-none text-ink">
                      {formatCents(line.owedCents, locale)}
                    </p>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-gray-100 pt-2 text-xs text-neutral-700">
                    <dt>{copy.detail.columns.commission}</dt>
                    <dd className="text-right font-semibold text-ink">{formatCents(line.commissionCents, locale)}</dd>
                    <dt>{copy.detail.columns.paid}</dt>
                    <dd className="text-right font-semibold text-ink">{formatCents(line.paidCents, locale)}</dd>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
        {data.deductionsCents > 0 ? <p className="mt-3 text-sm text-neutral-700">{copy.detail.deductionsHint}</p> : null}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="text-xl font-semibold text-ink">{copy.form.title}</h3>
        {data.lines.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-700">{copy.detail.nothingToPay}</p>
        ) : (
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (canRecord) setConfirming(true);
            }}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="text-sm font-medium text-neutral-700" htmlFor={`${idPrefix}-method`}>
                  {copy.form.methodLabel}
                </label>
                <select
                  className={control}
                  disabled={submitting}
                  id={`${idPrefix}-method`}
                  onChange={(e) => setMethod(e.target.value as AdminPayoutMethod)}
                  value={method}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {copy.form.method[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="text-sm font-medium text-neutral-700" htmlFor={`${idPrefix}-reference`}>
                  {copy.form.referenceLabel}
                </label>
                <input
                  autoComplete="off"
                  className={control}
                  disabled={submitting}
                  id={`${idPrefix}-reference`}
                  maxLength={200}
                  onChange={(e) => setReference(e.target.value)}
                  required
                  type="text"
                  value={reference}
                />
                <p className="mt-1 text-xs text-neutral-500">{copy.form.referenceHint}</p>
              </div>
              <div className="min-w-0">
                <label className="text-sm font-medium text-neutral-700" htmlFor={`${idPrefix}-date`}>
                  {copy.form.dateLabel}
                </label>
                <input
                  className={control}
                  disabled={submitting}
                  id={`${idPrefix}-date`}
                  max={todayLocal()}
                  onChange={(e) => setPayoutDate(e.target.value)}
                  required
                  type="date"
                  value={payoutDate}
                />
              </div>
            </div>

            <p className="mt-4 text-sm text-neutral-700">
              {selectedCount === 1
                ? copy.form.selectedCountOne
                : interpolateTemplate(copy.form.selectedCount, { n: String(selectedCount) })}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">
              {copy.form.totalLabel}: <span className="font-barlow-condensed text-2xl font-bold">{formatCents(total, locale)}</span>
            </p>
            {total <= 0 && data.deductionsCents > 0 ? (
              <p className="mt-2 text-sm text-amber-800" role="note">{copy.detail.carryOver}</p>
            ) : null}

            <Button aria-busy={submitting} className="mt-4 w-full sm:w-auto" disabled={!canRecord || submitting} type="submit">
              {submitting ? copy.form.submitting : copy.form.submit}
            </Button>
          </form>
        )}
        <div aria-live="polite" className="mt-3 min-h-5">
          {feedback ? (
            <p className={`text-sm ${feedback.kind === "success" ? "text-green-700" : "text-red-700"}`} role={feedback.kind === "error" ? "alert" : "status"}>
              {feedback.message}
            </p>
          ) : null}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-semibold text-ink">{copy.history.title}</h3>
        {data.payouts.length === 0 ? (
          <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-ink">{copy.history.empty}</p>
        ) : (
          <ul className="space-y-3">
            {data.payouts.map((p) => (
              <li className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" key={p.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">
                    {dateText(p.payoutDate)} · {copy.form.method[p.method]}
                  </p>
                  <p className="font-barlow-condensed text-2xl font-bold leading-none text-ink">{formatCents(p.totalCents, locale)}</p>
                </div>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-neutral-700">
                  <dt>{copy.history.columns.reference}</dt>
                  <dd className="break-all text-right font-semibold text-ink">{p.reference}</dd>
                  <dt>{copy.history.columns.recordedBy}</dt>
                  <dd className="text-right font-semibold text-ink">{p.recordedByName ?? "—"}</dd>
                  <dt>{copy.history.columns.items}</dt>
                  <dd className="text-right font-semibold text-ink">{p.items.length === 1
                    ? copy.history.itemsOne
                    : interpolateTemplate(copy.history.items, { n: String(p.items.length) })}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmModal
        cancelLabel={copy.confirm.cancel}
        confirmLabel={copy.confirm.confirm}
        confirmingLabel={copy.form.submitting}
        description={interpolateTemplate(copy.confirm.body, {
          total: formatCents(total, locale),
          tripper: data.tripper.name,
          method: copy.form.method[method],
          reference: reference.trim(),
        })}
        icon={Banknote}
        isConfirming={submitting}
        onConfirm={() => void record()}
        onOpenChange={(open) => {
          if (!submitting) setConfirming(open);
        }}
        open={confirming}
        title={copy.confirm.title}
      />
    </div>
  );
}
