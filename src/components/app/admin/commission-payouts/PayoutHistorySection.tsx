import type { AdminTripperPayouts } from "@/lib/admin/types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import { formatCents } from "./payoutSelection";

interface PayoutHistorySectionProps {
  copy: AdminCommissionPayoutsDict;
  locale: string;
  payouts: AdminTripperPayouts["payouts"];
}

const dateText = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale.startsWith("en") ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });

/** The payouts already recorded for a Tripper. */
export function PayoutHistorySection({ copy, locale, payouts }: PayoutHistorySectionProps) {
  return (
    <section>
      <h3 className="font-semibold mb-3 text-ink text-xl">{copy.history.title}</h3>
      {payouts.length === 0 ? (
        <p className="bg-white border border-gray-200 p-6 rounded-xl text-center text-ink text-sm">{copy.history.empty}</p>
      ) : (
        <ul className="space-y-3">
          {payouts.map((p) => (
            <li className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm" key={p.id}>
              <div className="flex flex-wrap gap-2 items-baseline justify-between">
                <p className="font-semibold text-ink text-sm">
                  {dateText(p.payoutDate, locale)} · {copy.form.method[p.method]}
                </p>
                <p className="font-barlow-condensed font-bold leading-none text-2xl text-ink">
                  {formatCents(p.totalCents, locale)}
                </p>
              </div>
              <dl className="gap-x-4 gap-y-1 grid grid-cols-[auto_1fr] mt-2 text-neutral-700 text-xs">
                <dt>{copy.history.columns.reference}</dt>
                <dd className="break-all font-semibold text-ink text-right">{p.reference}</dd>
                <dt>{copy.history.columns.recordedBy}</dt>
                <dd className="font-semibold text-ink text-right">{p.recordedByName ?? "—"}</dd>
                <dt>{copy.history.columns.items}</dt>
                <dd className="font-semibold text-ink text-right">
                  {p.items.length === 1
                    ? copy.history.itemsOne
                    : interpolateTemplate(copy.history.items, { n: String(p.items.length) })}
                </dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
