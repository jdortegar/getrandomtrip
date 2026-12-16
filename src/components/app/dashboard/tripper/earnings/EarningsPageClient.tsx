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
        <p className="font-semibold text-primary text-xs tracking-[0.18em] uppercase">
          {copy.eyebrow}
        </p>
        <h2 className="font-barlow-condensed font-bold leading-none mt-1.5 text-3xl text-ink uppercase">
          {copy.title}
        </h2>
        <p className="mt-2 text-neutral-700 text-sm">{copy.description}</p>
      </div>

      <div className={cn("gap-4 grid grid-cols-1", "sm:grid-cols-2 lg:grid-cols-3")}>
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <div
              className="bg-white flex flex-col gap-4 p-5 ring-1 ring-gray-200 rounded-2xl shadow-sm"
              key={card.key}
            >
              <div className="flex gap-3 items-center justify-between">
                <p className="font-semibold min-w-0 text-[11px] text-ink tracking-[0.14em] uppercase">
                  {card.label}
                </p>
                <span
                  className={cn(
                    "grid h-10 place-items-center rounded-full shrink-0 w-10",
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
              <div className="flex gap-3.5 items-stretch">
                <span className="bg-feature rounded-full w-1" />
                <p className="font-barlow-condensed font-bold leading-[0.9] text-4xl text-ink">
                  {card.value}
                </p>
              </div>
              <p className="text-neutral-700 text-xs">{card.hint}</p>
            </div>
          );
        })}
      </div>

      <section>
        <h3 className="font-semibold mb-3 text-ink text-xl">
          {copy.list.title}
        </h3>
        {entries.length === 0 ? (
          <div className="bg-white border border-gray-200 py-16 rounded-xl shadow-sm text-center">
            <p className="font-semibold mb-2 text-neutral-700 text-sm">
              {copy.emptyState.title}
            </p>
            <p className="px-4 text-ink text-sm">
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
