import type { AdminCommissionFreeze, AdminFrozenTripper } from "@/lib/admin/types";
import type { AdminTripFulfillmentDict } from "@/lib/types/dictionary";
import { BookingCostsSection } from "./BookingCostsSection";
import { ManualLandingTripper } from "./ManualLandingTripper";
import styles from "./fulfillment.module.css";

interface TripCommissionPanelProps {
  copy: AdminTripFulfillmentDict["commission"];
  /** Null for a booking paid before the commission system. */
  freeze: AdminCommissionFreeze | null;
  locale: string;
  /** Reload the record after an admin sets the Landing Tripper by hand. */
  onChanged?: () => void;
  /** The booking has been paid (confirmed); an unpaid trip shows no panel. */
  paid: boolean;
  /** When given, a booking with a frozen record also shows the admin costs form and the commissions. */
  tripId?: string;
}

/** Admin-only view of what a booking froze when it was paid. */
export function TripCommissionPanel({ copy, freeze, locale, onChanged, paid, tripId }: TripCommissionPanelProps) {
  if (!freeze && !paid) return null;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const usd = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });

  const tripper = (label: string, value: AdminFrozenTripper | null) => (
    <div className="min-w-0">
      <dt className="font-medium text-neutral-500 text-sm">{label}</dt>
      <dd className="mt-1 text-ink text-sm [overflow-wrap:anywhere]">
        {value ? (
          <>
            {value.name ?? copy.deletedAccount}
            {value.id === null && value.name ? ` (${copy.deletedAccount})` : ""}
            <span className="block text-neutral-500">
              {copy.rate}: {percent.format(value.rate)}
            </span>
          </>
        ) : (
          copy.none
        )}
      </dd>
    </div>
  );

  let fee: string | null = null;
  if (freeze) {
    const { status, amountUsd } = freeze.stripeFee;
    fee =
      status === "SETTLED" && amountUsd !== null
        ? usd.format(amountUsd)
        : status === "UNSUPPORTED_CURRENCY"
          ? copy.feeUnsupportedCurrency
          : copy.feePending;
  }

  return (
    <section
      aria-labelledby="booking-commission-title"
      className={styles.panel}
      data-component="TripCommissionPanel"
    >
      <div className={styles.panelBody}>
        <p className="font-semibold text-primary text-xs tracking-[0.18em] uppercase">{copy.eyebrow}</p>
        <h2 className={styles.panelTitle} id="booking-commission-title">
          {copy.title}
        </h2>
        <p className={styles.panelDesc}>{copy.description}</p>
        {freeze ? (
          <dl className="gap-4 grid min-w-0 mt-4 sm:grid-cols-2 xl:grid-cols-5">
            {tripper(copy.landingTripper, freeze.landing)}
            {tripper(copy.linkedTripper, freeze.linked)}
            {tripper(copy.referrerTripper, freeze.referrer)}
            <div className="min-w-0">
              <dt className="font-medium text-neutral-500 text-sm">{copy.stripeFee}</dt>
              <dd className="mt-1 text-ink text-sm">{fee}</dd>
            </div>
            <div className="min-w-0">
              <dt className="font-medium text-neutral-500 text-sm">{copy.frozenAt}</dt>
              <dd className="mt-1 text-ink text-sm">
                {new Date(freeze.frozenAt).toLocaleDateString(locale, { dateStyle: "medium" })}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-neutral-700 text-sm">{copy.notFrozen}</p>
        )}
        {tripId ? <ManualLandingTripper copy={copy.manual} freeze={freeze} locale={locale} onChanged={onChanged} tripId={tripId} /> : null}
        {freeze && tripId ? (
          <BookingCostsSection copy={copy} key={`${tripId}:${freeze.landing?.id ?? ""}:${freeze.refundsUnconfirmed}`} locale={locale} tripId={tripId} />
        ) : null}
      </div>
    </section>
  );
}
