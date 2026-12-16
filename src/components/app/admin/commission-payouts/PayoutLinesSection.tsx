import type { AdminPayoutLine } from "@/lib/admin/types";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import { formatCents, lineKey } from "./payoutSelection";

interface PayoutLinesSectionProps {
  copy: AdminCommissionPayoutsDict["detail"];
  deductionsCents: number;
  disabled: boolean;
  idPrefix: string;
  lines: AdminPayoutLine[];
  locale: string;
  onToggle: (key: string, checked: boolean) => void;
  selected: Set<string>;
}

/** Payable commissions and deductions; payable lines can be left out of the payout. */
export function PayoutLinesSection({
  copy,
  deductionsCents,
  disabled,
  idPrefix,
  lines,
  locale,
  onToggle,
  selected,
}: PayoutLinesSectionProps) {
  return (
    <section>
      <h3 className="font-semibold mb-3 text-ink text-xl">{copy.linesTitle}</h3>
      {lines.length === 0 ? (
        <p className="bg-white border border-gray-200 p-6 rounded-xl text-center text-ink text-sm">{copy.linesEmpty}</p>
      ) : (
        <ul className="space-y-3">
          {lines.map((line) => {
            const key = lineKey(line);
            const id = `${idPrefix}-${key}`;
            return (
              <li className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm" key={key}>
                <div className="flex gap-3 items-start">
                  <input
                    checked={line.required || selected.has(key)}
                    className="accent-primary h-5 mt-1 shrink-0 w-5"
                    disabled={line.required || disabled}
                    id={id}
                    onChange={(e) => onToggle(key, e.target.checked)}
                    type="checkbox"
                  />
                  <label className="flex-1 min-w-0 text-ink text-sm" htmlFor={id}>
                    <span className="block font-semibold">
                      {copy.columns.booking} #{line.tripRequestId.slice(-6)} · {copy.role[line.role]}
                    </span>
                    <span className="block text-neutral-700">
                      {copy.kind[line.kind]}
                      {line.required ? ` · ${copy.required}` : ""}
                    </span>
                  </label>
                  <p className="font-barlow-condensed font-bold leading-none shrink-0 text-2xl text-ink">
                    {formatCents(line.owedCents, locale)}
                  </p>
                </div>
                <dl className="border-gray-100 border-t gap-x-4 gap-y-1 grid grid-cols-2 mt-3 pt-2 text-neutral-700 text-xs">
                  <dt>{copy.columns.commission}</dt>
                  <dd className="font-semibold text-ink text-right">{formatCents(line.commissionCents, locale)}</dd>
                  <dt>{copy.columns.paid}</dt>
                  <dd className="font-semibold text-ink text-right">{formatCents(line.paidCents, locale)}</dd>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {deductionsCents > 0 ? <p className="mt-3 text-neutral-700 text-sm">{copy.deductionsHint}</p> : null}
    </section>
  );
}
