import type { AdminBookingCommission } from "@/lib/admin/types";
import { formatPercent, formatUsd } from "@/lib/helpers/formatAmounts";
import type { AdminBookingResultsDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";

interface BookingCommissionResultsProps {
  commission: AdminBookingCommission;
  copy: AdminBookingResultsDict;
  locale: string;
}

/** Net sales, margin and what each beneficiary earns, straight from the calculator. */
export function BookingCommissionResults({ commission, copy, locale }: BookingCommissionResultsProps) {
  const usd = (value: number) => formatUsd(value, locale);
  const money = (value: number | null) => (value === null ? copy.notAvailable : usd(value));
  const reasons = { BUYER: copy.reasonBuyer, SAME_AS_LANDING: copy.reasonSameAsLanding, NO_BASE: copy.reasonNoBase };
  const pending = commission.state === "PENDING_CALCULATION";

  const figure = (label: string, value: string) => (
    <div className="min-w-0">
      <dt className="font-medium text-neutral-500 text-sm">{label}</dt>
      <dd className="mt-1 text-ink text-sm">{value}</dd>
    </div>
  );

  return (
    <div className="mt-6" data-component="BookingCommissionResults">
      <div className="flex flex-wrap gap-2 items-center">
        <h3 className="font-semibold text-base text-ink">{copy.title}</h3>
        <span
          className="bg-neutral-100 font-medium px-2 py-0.5 rounded-full text-neutral-700 text-xs"
          data-state={commission.state}
        >
          {copy.states[commission.state]}
        </span>
      </div>
      {pending ? <p className="mt-1 text-neutral-500 text-sm">{copy.pendingHint}</p> : null}
      <dl className={cn("gap-4 grid grid-cols-1 mt-3", "sm:grid-cols-2 xl:grid-cols-4")}>
        {figure(copy.amountCharged, usd(commission.amountChargedUsd))}
        {figure(copy.refunds, usd(commission.refundsUsd))}
        {figure(copy.netSales, money(commission.netSalesUsd))}
        {figure(copy.margin, money(commission.marginUsd))}
      </dl>
      {commission.refundNotRecorded ? (
        <p className="mt-2 text-amber-700 text-sm">{copy.refundNotRecorded}</p>
      ) : null}
      <ul className={cn("gap-3 grid grid-cols-1 mt-4", "sm:grid-cols-2")}>
        {commission.beneficiaries.map((b) => (
          <li className="border border-neutral-200 min-w-0 p-3 rounded-md" data-role={b.role} key={b.role}>
            <p className="[overflow-wrap:anywhere] font-medium text-ink text-sm">{b.tripperName}</p>
            <p className="mt-1 text-neutral-500 text-sm">
              {copy.commission}: {money(b.amountUsd)}
            </p>
            <p className="text-neutral-500 text-xs">
              {formatPercent(b.rate, locale)} {b.baseKind === "MARGIN" ? copy.baseMargin : copy.baseNetSales}
              {b.baseUsd !== null ? ` (${usd(b.baseUsd)})` : ""}
            </p>
            {b.reason ? <p className="mt-1 text-neutral-600 text-xs">{reasons[b.reason]}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
