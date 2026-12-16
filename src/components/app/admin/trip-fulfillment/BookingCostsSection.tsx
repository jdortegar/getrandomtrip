"use client";

import { Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { AdminBookingCommission } from "@/lib/admin/types";
import type { AdminTripFulfillmentDict } from "@/lib/types/dictionary";
import { BookingCommissionResults } from "./BookingCommissionResults";
import { useBookingCosts } from "./useBookingCosts";

type AmountKey = "passedOnTaxesUsd" | "transportationUsd" | "hotelUsd" | "activitiesUsd" | "extrasUsd";
type FieldKey = AmountKey | "stripeFeeManualUsd";
type Pending = "save" | "finalize" | "reopen" | null;
type Feedback = { kind: "saved" | "reopened" } | { kind: "error"; message: string } | null;

const AMOUNT_FIELDS: { key: AmountKey; label: "passedOnTaxes" | "transportation" | "hotel" | "activities" | "extras" }[] = [
  { key: "passedOnTaxesUsd", label: "passedOnTaxes" },
  { key: "transportationUsd", label: "transportation" },
  { key: "hotelUsd", label: "hotel" },
  { key: "activitiesUsd", label: "activities" },
  { key: "extrasUsd", label: "extras" },
];

type FormState = Record<FieldKey, string> & { internalNotes: string };

const text = (value: number | null) => (value === null ? "" : String(value));
function toForm(c: AdminBookingCommission): FormState {
  return {
    passedOnTaxesUsd: text(c.costs.passedOnTaxesUsd),
    transportationUsd: text(c.costs.transportationUsd),
    hotelUsd: text(c.costs.hotelUsd),
    activitiesUsd: text(c.costs.activitiesUsd),
    extrasUsd: text(c.costs.extrasUsd),
    stripeFeeManualUsd: text(c.stripeFee.manualUsd),
    internalNotes: c.costs.internalNotes ?? "",
  };
}

/** Empty = null (not entered); otherwise a non-negative amount with up to 2 decimals. */
function parseAmount(raw: string): { value: number | null } | { error: true } {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") return { value: null };
  return /^\d+(\.\d{1,2})?$/.test(trimmed) ? { value: Number(trimmed) } : { error: true };
}

interface BookingCostsSectionProps {
  copy: AdminTripFulfillmentDict["commission"];
  locale: string;
  tripId: string;
}

/** Admin-only costs form plus the commissions it produces. Key by tripId. */
export function BookingCostsSection({ copy, locale, tripId }: BookingCostsSectionProps) {
  const { commission, loading, loadFailed, reload, submit } = useBookingCosts(tripId);
  const idPrefix = useId();
  const [form, setForm] = useState<FormState | null>(null);
  const [invalid, setInvalid] = useState<FieldKey[]>([]);
  const [pending, setPending] = useState<Pending>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  // Set synchronously, so a double click cannot start a second request before React re-renders.
  const inFlight = useRef(false);
  const t = copy.costs;

  // Re-seed the form whenever the server hands back a new commission.
  const [seededFrom, setSeededFrom] = useState<AdminBookingCommission | null>(null);
  if (commission && commission !== seededFrom) {
    setSeededFrom(commission);
    setForm(toForm(commission));
  }

  if (loading && !commission) {
    return <p className="mt-6 text-neutral-500 text-sm" role="status">{t.loading}</p>;
  }
  if (loadFailed && !commission) {
    return (
      <div className="mt-6">
        <p className="text-red-700 text-sm" role="alert">{t.loadFailed}</p>
        <Button className="mt-2" onClick={reload} size="sm" type="button" variant="secondary">{t.retry}</Button>
      </div>
    );
  }
  // No commission record: the panel's own "paid before the system" message covers it.
  if (!commission || !form) return null;

  // Paid out: the payout was computed from these costs, so they are frozen for good.
  const paid = commission.commissionPaid;
  const locked = commission.costs.final || paid;
  const feeEditable = commission.stripeFee.status !== "SETTLED";
  const feeHint = commission.stripeFee.status === "PENDING" ? t.manualFeePendingHint : t.manualFeeHint;
  const busy = pending !== null;
  const labelOf = (key: string) => {
    const field = AMOUNT_FIELDS.find((f) => f.key === key);
    return field ? t.fields[field.label] : key;
  };
  const errorFor = (error: string, fields?: string[] | Record<string, string>) => {
    switch (error) {
      case "missing_costs":
        return interpolateTemplate(t.errors.missingCosts, { fields: (Array.isArray(fields) ? fields : []).map(labelOf).join(", ") });
      case "costs_final":
        return t.errors.costsFinal;
      case "commission_paid":
        return t.errors.commissionPaid;
      case "fee_not_editable":
        return t.errors.feeNotEditable;
      case "conflict":
        return t.errors.conflict;
      case "forbidden":
        return t.errors.forbidden;
      case "invalid_request":
        return t.errors.invalidAmount;
      default:
        return t.errors.saveFailed;
    }
  };

  async function run(action: Exclude<Pending, null>) {
    if (inFlight.current || busy || !form) return;
    setFeedback(null);
    setInvalid([]);
    let body: Record<string, unknown> = { action };
    if (action !== "reopen") {
      const keys: FieldKey[] = [...AMOUNT_FIELDS.map((f) => f.key), ...(feeEditable ? (["stripeFeeManualUsd"] as const) : [])];
      const bad: FieldKey[] = [];
      for (const key of keys) {
        const parsed = parseAmount(form[key]);
        if ("error" in parsed) bad.push(key);
        else body[key] = parsed.value;
      }
      if (bad.length > 0) {
        setInvalid(bad);
        setFeedback({ kind: "error", message: t.errors.invalidAmount });
        return;
      }
      body = { ...body, internalNotes: form.internalNotes.trim() === "" ? null : form.internalNotes };
    }
    inFlight.current = true;
    setPending(action);
    try {
      const result = await submit(body);
      if (result.ok) setFeedback({ kind: action === "reopen" ? "reopened" : "saved" });
      else setFeedback({ kind: "error", message: errorFor(result.error, result.fields) });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  const spinner = (action: Exclude<Pending, null>) =>
    pending === action ? <Loader2 aria-hidden className="animate-spin h-4 w-4" /> : null;

  const inputClass = cn(
    "bg-white border border-neutral-300 min-w-0 mt-1 px-3 py-2 rounded-md text-base text-ink w-full",
    "aria-[invalid=true]:border-red-600 disabled:bg-neutral-100 disabled:text-neutral-500",
  );
  const amountInput = (key: FieldKey, label: string, hint?: string) => {
    const id = `${idPrefix}-${key}`;
    return (
      <div className="min-w-0" key={key}>
        <label className="font-medium text-neutral-700 text-sm" htmlFor={id}>{label}</label>
        <input
          aria-invalid={invalid.includes(key)}
          autoComplete="off"
          className={inputClass}
          disabled={locked || busy}
          id={id}
          inputMode="decimal"
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          placeholder="—"
          type="text"
          value={form[key]}
        />
        {hint ? <p className="mt-1 text-neutral-500 text-xs">{hint}</p> : null}
      </div>
    );
  };

  const finalizedOn = commission.costs.finalizedAt
    ? new Date(commission.costs.finalizedAt).toLocaleDateString(locale, { dateStyle: "medium" })
    : "";
  const notesId = `${idPrefix}-notes`;

  return (
    <div className="border-neutral-200 border-t mt-6 pt-6" data-component="BookingCostsSection">
      <h3 className="font-semibold text-base text-ink">{t.title}</h3>
      <p className="mt-1 text-neutral-500 text-sm">{t.description}</p>

      <form className="mt-4" onSubmit={(e) => e.preventDefault()}>
        <div className={cn("gap-4 grid grid-cols-1", "sm:grid-cols-2 xl:grid-cols-3")}>
          {AMOUNT_FIELDS.map((f) => amountInput(f.key, t.fields[f.label], f.key === "passedOnTaxesUsd" ? t.amountHint : undefined))}
          {feeEditable ? amountInput("stripeFeeManualUsd", t.manualFee, feeHint) : null}
        </div>
        <div className="mt-4">
          <label className="font-medium text-neutral-700 text-sm" htmlFor={notesId}>{t.internalNotes}</label>
          <textarea
            className={inputClass}
            disabled={locked || busy}
            id={notesId}
            maxLength={5000}
            onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
            rows={3}
            value={form.internalNotes}
          />
          <p className="mt-1 text-neutral-500 text-xs">{t.internalNotesHint}</p>
        </div>

        {paid ? (
          <p className="mt-4 text-amber-800 text-sm" role="note">{t.paidHint}</p>
        ) : null}
        {commission.costs.final ? (
          <p className="mt-4 text-neutral-700 text-sm">
            {commission.costs.finalizedByName
              ? interpolateTemplate(t.finalizedBy, { date: finalizedOn, name: commission.costs.finalizedByName })
              : interpolateTemplate(t.finalizedNoName, { date: finalizedOn })}{" "}
            {t.finalizedHint}
          </p>
        ) : null}

        <div className={cn("flex flex-col flex-wrap gap-3 mt-4", "sm:flex-row")}>
          {locked && paid ? null : locked ? (
            <Button aria-busy={pending === "reopen"} className={cn("gap-2 w-full", "sm:w-auto")} disabled={busy} onClick={() => run("reopen")} type="button" variant="secondary">
              {spinner("reopen")}
              {pending === "reopen" ? t.reopening : t.reopen}
            </Button>
          ) : (
            <>
              <Button aria-busy={pending === "save"} className={cn("gap-2 w-full", "sm:w-auto")} disabled={busy} onClick={() => run("save")} type="button" variant="secondary">
                {spinner("save")}
                {pending === "save" ? t.saving : t.save}
              </Button>
              <Button aria-busy={pending === "finalize"} className={cn("gap-2 w-full", "sm:w-auto")} disabled={busy} onClick={() => run("finalize")} type="button">
                {spinner("finalize")}
                {pending === "finalize" ? t.finalizing : t.finalize}
              </Button>
            </>
          )}
        </div>
        <div aria-live="polite" className="min-h-5 mt-3">
          {feedback?.kind === "error" ? (
            <p className="text-red-700 text-sm" role="alert">{feedback.message}</p>
          ) : feedback ? (
            <p className="text-green-700 text-sm" role="status">{feedback.kind === "saved" ? t.saved : t.reopened}</p>
          ) : null}
        </div>
      </form>

      <BookingCommissionResults commission={commission} copy={copy.results} locale={locale} />
    </div>
  );
}
