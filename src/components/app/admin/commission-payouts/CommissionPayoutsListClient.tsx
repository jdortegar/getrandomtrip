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
import { cn } from "@/lib/utils";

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
        <p className="font-semibold text-primary text-xs tracking-[0.18em] uppercase">{copy.eyebrow}</p>
        <h2 className="font-barlow-condensed font-bold leading-none mt-1.5 text-3xl text-ink uppercase">{copy.title}</h2>
        <p className="mt-2 text-neutral-700 text-sm">{copy.description}</p>
        <Link
          className={cn("font-semibold inline-block mt-3 text-[13px] text-primary tracking-[0.04em] uppercase", "hover:text-primary/80")}
          href={pathForLocale(safeLocale, "/dashboard/admin/payments")}
        >
          ← {copy.backToPayments}
        </Link>
      </div>

      {!data && !error ? <LoadingSpinner /> : null}
      {error && !data ? (
        <div role="alert">
          <p className="text-red-600 text-sm">{error}</p>
          <Button className="mt-2" onClick={() => setAttempt((n) => n + 1)} size="sm" type="button" variant="secondary">
            {copy.detail.retry}
          </Button>
        </div>
      ) : null}

      {data ? (
        <>
          {data.noAccount.count > 0 ? (
            <p className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900 text-sm" role="note">
              {interpolateTemplate(copy.list.noAccount, {
                count: String(data.noAccount.count),
                amount: formatCents(data.noAccount.totalCents, locale),
              })}
            </p>
          ) : null}

          <div className="bg-white border border-gray-200 overflow-hidden rounded-xl shadow-sm">
            {data.trippers.length === 0 ? (
              <p className="py-16 text-center text-ink text-sm">{copy.list.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[640px] text-left w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className={head}>{cols.tripper}</th>
                      <th className={head}>{cols.payable}</th>
                      <th className={head}>{cols.deductions}</th>
                      <th className={head}>{cols.balance}</th>
                      <th className={head}>{cols.paid}</th>
                      <th className={head}>{cols.lastPayout}</th>
                      <th className={head}>{cols.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-gray-50 divide-y">
                    {data.trippers.map((t) => (
                      <tr className={cn("transition-colors", "hover:bg-gray-50")} key={t.tripperId}>
                        <td className="font-semibold px-4 py-4 text-ink text-sm">{t.name}</td>
                        <td className="px-4 py-4 text-ink text-sm">{formatCents(t.payableCents, locale)}</td>
                        <td className="px-4 py-4 text-ink text-sm">{formatCents(t.deductionsCents, locale)}</td>
                        <td className="font-semibold px-4 py-4 text-ink text-sm">{formatCents(t.balanceCents, locale)}</td>
                        <td className="px-4 py-4 text-ink text-sm">{formatCents(t.paidCents, locale)}</td>
                        <td className="px-4 py-4 text-ink text-sm">{dateOf(t.lastPayoutDate, locale)}</td>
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
