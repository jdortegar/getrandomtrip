/**
 * What a payout line is. FIRST: never paid, payable now. ADJUSTMENT: paid
 * before and now worth more. DEDUCTION: paid before and now worth less.
 */
export const PAYOUT_LINE_KIND = {
  FIRST: "FIRST",
  ADJUSTMENT: "ADJUSTMENT",
  DEDUCTION: "DEDUCTION",
} as const;

export type PayoutLineKind = (typeof PAYOUT_LINE_KIND)[keyof typeof PAYOUT_LINE_KIND];
