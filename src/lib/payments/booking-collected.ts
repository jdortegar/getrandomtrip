/**
 * What a booking really collected and refunded, in USD cents.
 *
 * Collected money is what Stripe settled, not what was quoted: TOTAL mode is
 * the payment's amount; INDIVIDUAL mode is the sum of the settled shares,
 * top-ups and organizer remainders (unpaid, failed or cancelled ones add 0).
 *
 * Refunds come from `Payment.refundedAmount`: the refunded total of the whole
 * booking, written by the Stripe webhook (refund-sync.server.ts). For a split
 * payment it is the sum of every share's own `refundedAmount`. A refunded
 * status with no recorded amount is reported through `refundNotRecorded`,
 * never guessed.
 */

/** Statuses of a charge that really moved money (refunded ones did, before the refund). */
const COLLECTED_STATUSES = ["APPROVED", "COMPLETED", "PARTIALLY_REFUNDED", "REFUNDED"];
const REFUNDED_STATUSES = ["PARTIALLY_REFUNDED", "REFUNDED"];

export interface CollectedFacts {
  paymentMode: string;
  payment: {
    /** Major units, USD. */
    amount: number;
    status: string;
    refundedAmount: number;
    shares: { amount: number; status: string; kind: string }[];
  } | null;
}

export interface BookingCollected {
  chargedCents: number;
  refundsCents: number;
  /** A payment or share is marked refunded but no refunded amount was recorded. */
  refundNotRecorded: boolean;
}

const toCents = (amount: number) => Math.round(amount * 100);

export function bookingCollected({ paymentMode, payment }: CollectedFacts): BookingCollected {
  if (!payment) return { chargedCents: 0, refundsCents: 0, refundNotRecorded: false };
  const charges =
    paymentMode === "INDIVIDUAL"
      ? payment.shares.filter((s) => COLLECTED_STATUSES.includes(s.status))
      : COLLECTED_STATUSES.includes(payment.status)
        ? [payment]
        : [];
  const chargedCents = charges.reduce((sum, c) => sum + toCents(c.amount), 0);
  const refundsCents = Math.max(0, toCents(payment.refundedAmount));
  const markedRefunded =
    REFUNDED_STATUSES.includes(payment.status) || payment.shares.some((s) => REFUNDED_STATUSES.includes(s.status));
  return { chargedCents, refundsCents, refundNotRecorded: markedRefunded && refundsCents === 0 };
}

export interface IntentFacts {
  paymentMode: string;
  payment: {
    status: string;
    stripePaymentIntentId: string | null;
    /** Older payments keep their Stripe id only here (a PaymentIntent id starts with `pi_`). */
    providerPaymentId: string | null;
    shares: { status: string; stripePaymentIntentId: string | null }[];
  } | null;
}

/**
 * The Stripe PaymentIntent of every charge that moved money (refunded ones
 * included, they were charged first). TOTAL mode has one, INDIVIDUAL mode one
 * per collected share. Empty for a free booking or a payment with no Stripe id.
 */
export function collectedIntentIds({ paymentMode, payment }: IntentFacts): string[] {
  if (!payment) return [];
  if (paymentMode === "INDIVIDUAL") {
    return payment.shares
      .filter((s) => COLLECTED_STATUSES.includes(s.status) && s.stripePaymentIntentId)
      .map((s) => s.stripePaymentIntentId as string);
  }
  if (!COLLECTED_STATUSES.includes(payment.status)) return [];
  const legacy = payment.providerPaymentId?.startsWith("pi_") ? payment.providerPaymentId : null;
  const id = payment.stripePaymentIntentId ?? legacy;
  return id ? [id] : [];
}
