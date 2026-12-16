import type { TripperEarningsDict } from "@/lib/types/dictionary";
import { BADGE_TONES } from "@/components/ui/badgeTones";
import { cn } from "@/lib/utils";
import type {
  TripperCommissionEntry,
  TripperCommissionState,
} from "@/types/tripper";
import { formatDate, formatRate, formatUsd } from "./formatEarnings";

interface CommissionCardProps {
  copy: TripperEarningsDict;
  entry: TripperCommissionEntry;
  locale: string;
}

const STATE_TONE: Record<TripperCommissionState, keyof typeof BADGE_TONES> = {
  CALCULATED: "sage",
  PAID: "teal",
  PAYABLE: "success",
  PENDING_CALCULATION: "ochre",
  PRIOR_SYSTEM: "ground",
};

const money = (value: number | null) =>
  value === null ? "—" : formatUsd(value);

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="min-w-0 text-neutral-700">{label}</dt>
      <dd className="shrink-0 font-semibold text-ink">{value}</dd>
    </div>
  );
}

/** Rows of the detail block. Each role gets only its own figures. */
function detailRows(
  entry: TripperCommissionEntry,
  copy: TripperEarningsDict["fields"],
) {
  if (entry.view === "LANDING") {
    return [
      [copy.amountCharged, entry.amountChargedUsd],
      [copy.refunds, entry.refundsUsd],
      [copy.passedOnTaxes, entry.passedOnTaxesUsd],
      [copy.transportation, entry.costs.transportationUsd],
      [copy.hotel, entry.costs.hotelUsd],
      [copy.activities, entry.costs.activitiesUsd],
      [copy.extras, entry.costs.extrasUsd],
      [copy.stripeFee, entry.stripeFeeUsd],
      [copy.margin, entry.marginUsd],
    ] as const;
  }
  if (entry.view === "LINKED")
    return [[copy.netSales, entry.netSalesUsd]] as const;
  if (entry.view === "REFERRER")
    return [[copy.margin, entry.marginUsd]] as const;
  return [];
}

function noteFor(
  entry: TripperCommissionEntry,
  copy: TripperEarningsDict,
): string | null {
  if (entry.view === "PRIOR_SYSTEM") return copy.notes.prior;
  if (entry.state === "PAID") {
    // What changed since the payout, in plain words; nothing to explain otherwise.
    const adjustment = entry.adjustmentUsd ?? 0;
    if (adjustment < 0) {
      return copy.notes.deduction.replace("{{amount}}", formatUsd(-adjustment));
    }
    if (adjustment > 0) {
      return copy.notes.adjustment.replace("{{amount}}", formatUsd(adjustment));
    }
    return copy.notes.paid;
  }
  if (entry.state === "PENDING_CALCULATION") return copy.notes.pending;
  if (entry.reason) return copy.reasons[entry.reason];
  if (entry.view === "LANDING" && entry.alsoLinked)
    return copy.reasons.ALSO_LINKED;
  if (entry.view === "REFERRER") return copy.notes.referrer;
  if (entry.state === "CALCULATED") {
    return entry.tripCancelled
      ? copy.notes.calculatedCancelled
      : copy.notes.calculated;
  }
  return null;
}

export function CommissionCard({ copy, entry, locale }: CommissionCardProps) {
  const tone = BADGE_TONES[STATE_TONE[entry.state]];
  const hasAmounts =
    entry.view !== "PRIOR_SYSTEM" && entry.state !== "PENDING_CALCULATION";
  const rows = hasAmounts ? detailRows(entry, copy.fields) : [];
  const note = noteFor(entry, copy);
  const commission = entry.view === "PRIOR_SYSTEM" ? null : entry.commissionUsd;
  // An entry that also explains a 0 commission (buyer, no base) keeps its note visible.
  const alsoLinkedNote =
    entry.view === "LANDING" && entry.alsoLinked && entry.reason
      ? copy.reasons.ALSO_LINKED
      : null;

  return (
    <li
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
      data-component="CommissionCard"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            {copy.role[entry.view]}
          </p>
          <p className="mt-1 break-all text-sm text-neutral-700">
            {copy.list.booking}{" "}
            <span className="font-semibold text-ink">
              #{entry.bookingId.slice(-6)}
            </span>
            {" · "}
            {copy.list.paidOn} {formatDate(entry.paidAt, locale)}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
            tone.badge,
          )}
        >
          <span
            aria-hidden
            className={cn("h-1.5 w-1.5 rounded-full", tone.dot)}
          />
          {copy.state[entry.state]}
        </span>
      </div>

      {entry.view !== "PRIOR_SYSTEM" && (
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
              {copy.list.commission}
            </p>
            <p className="mt-1 font-barlow-condensed text-4xl font-bold leading-none text-ink">
              {money(commission)}
            </p>
          </div>
          <p className="shrink-0 text-sm text-neutral-700">
            {copy.list.rate}{" "}
            <span className="font-semibold text-ink">
              {formatRate(entry.rate)}
            </span>
          </p>
        </div>
      )}

      {entry.view !== "PRIOR_SYSTEM" && entry.payout && (
        <dl className="mt-3 divide-y divide-gray-50 rounded-lg bg-gray-50 px-3">
          <Row
            label={copy.list.paidOnDate}
            value={formatDate(entry.payout.date, locale)}
          />
          <Row
            label={copy.list.method}
            value={copy.method[entry.payout.method]}
          />
          <Row label={copy.list.reference} value={entry.payout.reference} />
        </dl>
      )}

      {note && <p className="mt-3 text-sm text-neutral-700">{note}</p>}
      {alsoLinkedNote && (
        <p className="mt-1 text-sm text-neutral-700">{alsoLinkedNote}</p>
      )}

      {rows.length > 0 && (
        <details className="group mt-3 border-t border-gray-100 pt-2">
          <summary className="cursor-pointer list-none py-1.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-primary">
            <span className="group-open:hidden">{copy.list.showDetails}</span>
            <span className="hidden group-open:inline">
              {copy.list.hideDetails}
            </span>
          </summary>
          <dl className="divide-y divide-gray-50">
            {rows.map(([label, value]) => (
              <Row key={label} label={label} value={money(value)} />
            ))}
          </dl>
        </details>
      )}
    </li>
  );
}
