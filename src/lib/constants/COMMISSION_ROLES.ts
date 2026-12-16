/** The Trippers a booking can pay a commission to. Mirrors the `CommissionPayoutRole` database enum. */
export const COMMISSION_ROLE = {
  LANDING: "LANDING",
  LINKED: "LINKED",
  REFERRER: "REFERRER",
} as const;

export type CommissionRole = (typeof COMMISSION_ROLE)[keyof typeof COMMISSION_ROLE];
