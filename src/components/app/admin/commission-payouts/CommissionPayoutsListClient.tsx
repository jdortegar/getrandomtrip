"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import { Button } from "@/components/ui/Button";
import type { AdminPayoutsOverview } from "@/lib/admin/types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { hasLocale } from "@/lib/i18n/config";
import type { AdminCommissionPayoutsDict } from "@/lib/types/dictionary";
import { formatCents } from "./payoutSelection";

interface CommissionPayoutsListClientProps {
  copy: AdminCommissionPayoutsDict;
  locale: string;
}

const dateOf = (iso: string | null, locale: string) =>
  iso
    ? new Date(iso).toLocaleDateString(locale.startsWith("en") ? "en-US" : "es-ES", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        year: "numeric",
      })
    : "—";

/** Admin: every Tripper with something to pay, to deduct or already paid. Opening one records a payout. */
export function CommissionPayoutsListClient({ copy, locale }: CommissionPayoutsListClientProps) {
  const [data, setData] = useState<AdminPayoutsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const safeLocale = hasLocale(locale) ? locale : "es";

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/commission-payouts", { cache: "no-store" });
        const body = (await res.json()) as AdminPayoutsOverview & { error?: string };
        if (cancelled) return;
        if (!res.ok) setError(copy.list.errorLoad);
        else {
          setError(null);
          setData(body);
        }
      } catch {
        if (!cancelled) setError(copy.list.errorLoad);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, copy.list.errorLoad]);

  const cols = copy.list.columns;
  const head = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ink";

  return (
    <div className="space-y-6" data-component="CommissionPayoutsListClient">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm text-neutral-700">{copy.description}</p>
        <Link
          className="mt-3 inline-block text-[13px] font-semibold uppercase tracking-[0.04em] text-primary hover:text-primary/80"
          href={pathForLocale(safeLocale, "/dashboard/admin/payments")}
        >
          ← {copy.backToPayments}
        </Link>
      </div>

      {!data && !error ? <LoadingSpinner /> : null}
      {error && !data ? (
        <div role="alert">
          <p className="text-sm text-red-600">{error}</p>
          <Button className="mt-2" onClick={() => setAttempt((n) => n + 1)} size="sm" type="button" variant="secondary">
            {copy.detail.retry}
          </Button>
        </div>
      ) : null}

      {data ? (
        <>
          {data.noAccount.count > 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="note">
              {interpolateTemplate(copy.list.noAccount, {
                count: String(data.noAccount.count),
                amount: formatCents(data.noAccount.totalCents, locale),
              })}
            </p>
          ) : null}

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            {data.trippers.length === 0 ? (
              <p className="py-16 text-center text-sm text-ink">{copy.list.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className={head}>{cols.tripper}</th>
                      <th className={head}>{cols.payable}</th>
                      <th className={head}>{cols.deductions}</th>
                      <th className={head}>{cols.balance}</th>
                      <th className={head}>{cols.paid}</th>
                      <th className={head}>{cols.lastPayout}</th>
                      <th className={head}>{cols.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {data.trippers.map((t) => (
                      <tr className="transition-colors hover:bg-gray-50" key={t.tripperId}>
                        <td className="px-4 py-4 text-sm font-semibold text-ink">{t.name}</td>
                        <td className="px-4 py-4 text-sm text-ink">{formatCents(t.payableCents, locale)}</td>
                        <td className="px-4 py-4 text-sm text-ink">{formatCents(t.deductionsCents, locale)}</td>
                        <td className="px-4 py-4 text-sm font-semibold text-ink">{formatCents(t.balanceCents, locale)}</td>
                        <td className="px-4 py-4 text-sm text-ink">{formatCents(t.paidCents, locale)}</td>
                        <td className="px-4 py-4 text-sm text-ink">{dateOf(t.lastPayoutDate, locale)}</td>
                        <td className="px-4 py-4">
                          <Button asChild size="sm" variant="secondary">
                            <Link
                              aria-label={interpolateTemplate(copy.list.openLabel, { name: t.name })}
                              href={pathForLocale(safeLocale, `/dashboard/admin/payments/tripper-payouts/${encodeURIComponent(t.tripperId)}`)}
                            >
                              {copy.list.open}
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
