import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import type { AdminPayoutMethod } from "@/lib/admin/types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { todayLocalDate } from "@/lib/helpers/todayLocalDate";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import { formatCents } from "./payoutSelection";

interface PayoutRecordFormProps {
  canRecord: boolean;
  copy: AdminCommissionPayoutsDict;
  deductionsCents: number;
  idPrefix: string;
  locale: string;
  method: AdminPayoutMethod;
  onMethodChange: (method: AdminPayoutMethod) => void;
  onPayoutDateChange: (date: string) => void;
  onReferenceChange: (reference: string) => void;
  onRequestConfirm: () => void;
  payoutDate: string;
  reference: string;
  selectedCount: number;
  submitting: boolean;
  totalCents: number;
}

const METHODS: AdminPayoutMethod[] = ["STRIPE", "MERCURY"];

const control = cn(
  "bg-white border border-neutral-300 min-w-0 mt-1 px-3 py-2 rounded-md text-base text-ink w-full",
  "disabled:bg-neutral-100 disabled:text-neutral-500",
);
const labelClass = "font-medium text-neutral-700 text-sm";

/** Method, reference and date of a transfer already made; submitting asks for confirmation first. */
export function PayoutRecordForm({
  canRecord,
  copy,
  deductionsCents,
  idPrefix,
  locale,
  method,
  onMethodChange,
  onPayoutDateChange,
  onReferenceChange,
  onRequestConfirm,
  payoutDate,
  reference,
  selectedCount,
  submitting,
  totalCents,
}: PayoutRecordFormProps) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (canRecord) onRequestConfirm();
  };

  return (
    <form className="mt-4" onSubmit={handleSubmit}>
      <div className={cn("gap-4 grid grid-cols-1", "sm:grid-cols-3")}>
        <div className="min-w-0">
          <label className={labelClass} htmlFor={`${idPrefix}-method`}>
            {copy.form.methodLabel}
          </label>
          <select
            className={control}
            disabled={submitting}
            id={`${idPrefix}-method`}
            onChange={(e) => onMethodChange(e.target.value as AdminPayoutMethod)}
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
          <label className={labelClass} htmlFor={`${idPrefix}-reference`}>
            {copy.form.referenceLabel}
          </label>
          <input
            autoComplete="off"
            className={control}
            disabled={submitting}
            id={`${idPrefix}-reference`}
            maxLength={200}
            onChange={(e) => onReferenceChange(e.target.value)}
            required
            type="text"
            value={reference}
          />
          <p className="mt-1 text-neutral-500 text-xs">{copy.form.referenceHint}</p>
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor={`${idPrefix}-date`}>
            {copy.form.dateLabel}
          </label>
          <input
            className={control}
            disabled={submitting}
            id={`${idPrefix}-date`}
            max={todayLocalDate()}
            onChange={(e) => onPayoutDateChange(e.target.value)}
            required
            type="date"
            value={payoutDate}
          />
        </div>
      </div>

      <p className="mt-4 text-neutral-700 text-sm">
        {selectedCount === 1
          ? copy.form.selectedCountOne
          : interpolateTemplate(copy.form.selectedCount, { n: String(selectedCount) })}
      </p>
      <p className="font-medium mt-1 text-ink text-sm">
        {copy.form.totalLabel}:{" "}
        <span className="font-barlow-condensed font-bold text-2xl">{formatCents(totalCents, locale)}</span>
      </p>
      {totalCents <= 0 && deductionsCents > 0 ? (
        <p className="mt-2 text-amber-800 text-sm" role="note">
          {copy.detail.carryOver}
        </p>
      ) : null}

      <Button
        aria-busy={submitting}
        className={cn("mt-4 w-full", "sm:w-auto")}
        disabled={!canRecord || submitting}
        type="submit"
      >
        {submitting ? copy.form.submitting : copy.form.submit}
      </Button>
    </form>
  );
}
