import type { AdminPayoutLine } from "@/lib/admin/types";

/**
 * Which commissions a payout includes. The admin chooses among payable lines;
 * deductions are always included and cannot be left out. Amounts are whole cents
 * the server computed: this only adds them up for display, and the server
 * recomputes and compares before recording anything.
 */

export const lineKey = (line: Pick<AdminPayoutLine, "tripRequestId" | "role">) => `${line.tripRequestId}:${line.role}`;

const choosable = (line: AdminPayoutLine) => !line.required;

export function defaultSelection(lines: AdminPayoutLine[]): Set<string> {
  return new Set(lines.filter(choosable).map(lineKey));
}

export function payoutTotalCents(lines: AdminPayoutLine[], selected: Set<string>): number {
  return lines.reduce((total, l) => (l.required || selected.has(lineKey(l)) ? total + l.owedCents : total), 0);
}

export function selectionFor(lines: AdminPayoutLine[], selected: Set<string>) {
  return lines.filter((l) => choosable(l) && selected.has(lineKey(l))).map((l) => ({ tripRequestId: l.tripRequestId, role: l.role }));
}

export function formatCents(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale.startsWith("en") ? "en-US" : "es-ES", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
  }).format(cents / 100);
}
