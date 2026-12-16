import type { AdminBookingCommission } from "@/lib/admin/types";
import type { AdminBookingResultsDict } from "@/lib/types/dictionary";

interface BookingCommissionResultsProps {
  commission: AdminBookingCommission;
  copy: AdminBookingResultsDict;
  locale: string;
}

/** Net sales, margin and what each beneficiary earns, straight from the calculator. */
export function BookingCommissionResults({ commission, copy, locale }: BookingCommissionResultsProps) {
  const usd = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const money = (value: number | null) => (value === null ? copy.notAvailable : usd.format(value));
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
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-ink text-base">{copy.title}</h3>
        <span
          className="bg-neutral-100 px-2 py-0.5 rounded-full font-medium text-neutral-700 text-xs"
          data-state={commission.state}
        >
          {copy.states[commission.state]}
        </span>
      </div>
      {pending ? <p className="mt-1 text-neutral-500 text-sm">{copy.pendingHint}</p> : null}
      <dl className="gap-4 grid mt-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {figure(copy.amountCharged, usd.format(commission.amountChargedUsd))}
        {figure(copy.refunds, usd.format(commission.refundsUsd))}
        {figure(copy.netSales, money(commission.netSalesUsd))}
        {figure(copy.margin, money(commission.marginUsd))}
      </dl>
      {commission.refundNotRecorded ? (
        <p className="mt-2 text-amber-700 text-sm">{copy.refundNotRecorded}</p>
      ) : null}
      <ul className="gap-3 grid mt-4 grid-cols-1 sm:grid-cols-2">
        {commission.beneficiaries.map((b) => (
          <li className="p-3 border border-neutral-200 rounded-md min-w-0" data-role={b.role} key={b.role}>
            <p className="font-medium text-ink text-sm [overflow-wrap:anywhere]">{b.tripperName}</p>
            <p className="mt-1 text-neutral-500 text-sm">
              {copy.commission}: {money(b.amountUsd)}
            </p>
            <p className="text-neutral-500 text-xs">
              {percent.format(b.rate)} {b.baseKind === "MARGIN" ? copy.baseMargin : copy.baseNetSales}
              {b.baseUsd !== null ? ` (${usd.format(b.baseUsd)})` : ""}
            </p>
            {b.reason ? <p className="mt-1 text-neutral-600 text-xs">{reasons[b.reason]}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
