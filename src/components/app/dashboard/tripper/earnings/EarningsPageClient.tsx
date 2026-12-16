import {
  BadgeDollarSign,
  CalendarClock,
  CircleCheck,
  Hourglass,
  History,
  MinusCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { TripperEarningsDict } from "@/lib/types/dictionary";
import type { TripperCommissions } from "@/types/tripper";
import { cn } from "@/lib/utils";
import { CommissionCard } from "./CommissionCard";
import { formatUsd } from "./formatEarnings";

interface EarningsPageClientProps {
  commissions: TripperCommissions;
  dict: TripperEarningsDict;
  locale: string;
}

interface KpiCard {
  gold?: boolean;
  hint: string;
  icon: LucideIcon;
  key: string;
  label: string;
  value: string | number;
}

/**
 * Presentation only: every figure arrives calculated and role-filtered from the
 * server. Payable and merely calculated amounts are separate figures and are
 * never added together, and neither is the paid total: each state is its own KPI.
 */
export function EarningsPageClient({
  commissions,
  dict: copy,
  locale,
}: EarningsPageClientProps) {
  const { counts, entries, totals } = commissions;

  const kpis: KpiCard[] = [
    {
      gold: true,
      hint: copy.kpiHints.payable,
      icon: BadgeDollarSign,
      key: "payable",
      label: copy.kpis.payable,
      value: formatUsd(totals.payableUsd),
    },
    {
      hint: copy.kpiHints.paid,
      icon: CircleCheck,
      key: "paid",
      label: copy.kpis.paid,
      value: formatUsd(totals.paidUsd),
    },
    ...(totals.outstandingDeductionUsd > 0
      ? [
          {
            hint: copy.kpiHints.deduction,
            icon: MinusCircle,
            key: "deduction",
            label: copy.kpis.deduction,
            value: formatUsd(totals.outstandingDeductionUsd),
          },
        ]
      : []),
    {
      hint: copy.kpiHints.calculated,
      icon: CalendarClock,
      key: "calculated",
      label: copy.kpis.calculated,
      value: formatUsd(totals.calculatedUsd),
    },
    {
      hint: copy.kpiHints.pendingCalculation,
      icon: Hourglass,
      key: "pending-calculation",
      label: copy.kpis.pendingCalculation,
      value: counts.pendingCalculation,
    },
    {
      hint: copy.kpiHints.priorSystem,
      icon: History,
      key: "prior-system",
      label: copy.kpis.priorSystem,
      value: counts.priorSystem,
    },
  ];

  return (
    <div className="space-y-6 text-left" data-component="EarningsPageClient">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {copy.eyebrow}
        </p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
          {copy.title}
        </h2>
        <p className="mt-2 text-sm text-neutral-700">{copy.description}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <div
              className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200"
              key={card.key}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                  {card.label}
                </p>
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                    card.gold ? "bg-feature/15" : "bg-secondary/10",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      card.gold ? "text-feature" : "text-secondary",
                    )}
                    strokeWidth={1.8}
                  />
                </span>
              </div>
              <div className="flex items-stretch gap-3.5">
                <span className="w-1 rounded-full bg-feature" />
                <p className="font-barlow-condensed text-4xl font-bold leading-[0.9] text-ink">
                  {card.value}
                </p>
              </div>
              <p className="text-xs text-neutral-700">{card.hint}</p>
            </div>
          );
        })}
      </div>

      <section>
        <h3 className="mb-3 text-xl font-semibold text-ink">
          {copy.list.title}
        </h3>
        {entries.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white py-16 text-center shadow-sm">
            <p className="mb-2 text-sm font-semibold text-neutral-700">
              {copy.emptyState.title}
            </p>
            <p className="px-4 text-sm text-ink">
              {copy.emptyState.description}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <CommissionCard
                copy={copy}
                entry={entry}
                key={`${entry.view}-${entry.bookingId}`}
                locale={locale}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
