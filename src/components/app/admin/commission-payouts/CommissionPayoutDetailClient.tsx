"use client";

import { Banknote } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { AdminPayoutMethod, AdminTripperPayouts } from "@/lib/admin/types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { todayLocalDate } from "@/lib/helpers/todayLocalDate";
import { hasLocale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import { PayoutHistorySection } from "./PayoutHistorySection";
import { PayoutLinesSection } from "./PayoutLinesSection";
import { PayoutRecordForm } from "./PayoutRecordForm";
import { PayoutStatCard } from "./PayoutStatCard";
import { defaultSelection, formatCents, payoutTotalCents, selectionFor } from "./payoutSelection";

interface CommissionPayoutDetailClientProps {
  copy: AdminCommissionPayoutsDict;
  locale: string;
  tripperId: string;
}

interface PayoutFeedback {
  kind: "success" | "error";
  message: string;
}

const ERROR_KEYS: Record<string, keyof AdminCommissionPayoutsDict["errors"]> = {
  changed: "changed",
  not_positive: "notPositive",
  invalid_request: "invalid",
  tripper_not_found: "notFound",
  Forbidden: "forbidden",
};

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
  const [payoutDate, setPayoutDate] = useState(todayLocalDate);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<PayoutFeedback | null>(null);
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
        <p className="text-red-600 text-sm">{loadError}</p>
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

  const handleToggle = (key: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <div className="space-y-8 text-left" data-component="CommissionPayoutDetailClient">
      <div>
        <Link
          className={cn("font-semibold text-[13px] text-primary tracking-[0.04em] uppercase", "hover:text-primary/80")}
          href={pathForLocale(safeLocale, "/dashboard/admin/payments/tripper-payouts")}
        >
          ← {copy.backToList}
        </Link>
        <p className="font-semibold mt-3 text-primary text-xs tracking-[0.18em] uppercase">{copy.eyebrow}</p>
        <h2 className="break-words font-barlow-condensed font-bold leading-none mt-1.5 text-3xl text-ink uppercase">
          {data.tripper.name}
        </h2>
        <p className="break-all mt-1 text-neutral-700 text-sm">{data.tripper.email}</p>
        <p className="mt-2 text-neutral-700 text-sm">{copy.description}</p>
      </div>

      <div className={cn("gap-3 grid grid-cols-1", "sm:grid-cols-3")}>
        <PayoutStatCard cents={data.payableCents} label={copy.detail.summary.payable} locale={locale} />
        <PayoutStatCard cents={data.deductionsCents} label={copy.detail.summary.deductions} locale={locale} />
        <PayoutStatCard cents={data.balanceCents} label={copy.detail.summary.balance} locale={locale} strong />
      </div>

      <PayoutLinesSection
        copy={copy.detail}
        deductionsCents={data.deductionsCents}
        disabled={submitting}
        idPrefix={idPrefix}
        lines={data.lines}
        locale={locale}
        onToggle={handleToggle}
        selected={selected}
      />

      <section className={cn("bg-white border border-gray-200 p-4 rounded-xl shadow-sm", "sm:p-5")}>
        <h3 className="font-semibold text-ink text-xl">{copy.form.title}</h3>
        {data.lines.length === 0 ? (
          <p className="mt-2 text-neutral-700 text-sm">{copy.detail.nothingToPay}</p>
        ) : (
          <PayoutRecordForm
            canRecord={canRecord}
            copy={copy}
            deductionsCents={data.deductionsCents}
            idPrefix={idPrefix}
            locale={locale}
            method={method}
            onMethodChange={setMethod}
            onPayoutDateChange={setPayoutDate}
            onReferenceChange={setReference}
            onRequestConfirm={() => setConfirming(true)}
            payoutDate={payoutDate}
            reference={reference}
            selectedCount={selectedCount}
            submitting={submitting}
            totalCents={total}
          />
        )}
        <div aria-live="polite" className="min-h-5 mt-3">
          {feedback ? (
            <p
              className={cn("text-sm", feedback.kind === "success" ? "text-green-700" : "text-red-700")}
              role={feedback.kind === "error" ? "alert" : "status"}
            >
              {feedback.message}
            </p>
          ) : null}
        </div>
      </section>

      <PayoutHistorySection copy={copy} locale={locale} payouts={data.payouts} />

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
