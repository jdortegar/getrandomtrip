import type { PayoutLineKind } from "@/lib/constants/PAYOUT_LINE_KINDS";
import type { CommissionState } from "./commission-calculator";

/**
 * What is owed to a Tripper for one commission (a booking snapshot and a role).
 * Pure, in whole cents, and the only place the rule lives:
 *
 *   owed = what the calculator says now - the sum of the payout items already recorded
 *
 * A commission never paid before is owed only while it is PAYABLE. Once any item
 * exists, every later difference is an adjustment, whatever the trip status is
 * by then (a refunded trip may be cancelled).
 *
 * - FIRST: never paid, PAYABLE, above 0.
 * - ADJUSTMENT: paid before, and now worth more (owed above 0).
 * - DEDUCTION: paid before, and now worth less (owed below 0), e.g. a refund.
 * - SETTLED: paid before, nothing left either way.
 * - NOT_PAYABLE: never paid and not payable (yet, or ever).
 */
export type CommissionSettlementKind = PayoutLineKind | "SETTLED" | "NOT_PAYABLE";

export interface CommissionSettlement {
  kind: CommissionSettlementKind;
  /** Net of every item recorded so far, signed. */
  paidCents: number;
  /** Signed: positive is owed to the Tripper, negative is owed back to us. */
  owedCents: number;
}

export function settleCommission(input: {
  /** The commission today. Null while it cannot be calculated. */
  amountCents: number | null;
  state: CommissionState;
  /** Signed amounts of the items already recorded for this snapshot and role. */
  paidCents: number[];
}): CommissionSettlement {
  const paid = input.paidCents.reduce((sum, c) => sum + c, 0);
  const hasPaid = input.paidCents.length > 0;
  const none = (kind: CommissionSettlementKind): CommissionSettlement => ({ kind, paidCents: paid, owedCents: 0 });

  if (input.amountCents === null) return none(hasPaid ? "SETTLED" : "NOT_PAYABLE");
  if (!hasPaid) {
    if (input.state !== "PAYABLE" || input.amountCents <= 0) return none("NOT_PAYABLE");
    return { kind: "FIRST", paidCents: 0, owedCents: input.amountCents };
  }
  const owed = input.amountCents - paid;
  if (owed === 0) return none("SETTLED");
  return { kind: owed > 0 ? "ADJUSTMENT" : "DEDUCTION", paidCents: paid, owedCents: owed };
}
