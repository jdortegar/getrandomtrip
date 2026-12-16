import { bookingCollected, collectedIntentIds } from "@/lib/payments/booking-collected";
import { COMPLIMENTARY_PROVIDER } from "@/lib/payments/complimentary";

/** Trip statuses of a booking that was confirmed (paid). CANCELLED trips are left out on purpose. */
const PAID_TRIP_STATUSES = ["CONFIRMED", "REVEALED", "COMPLETED"];
/** Shares an organizer or invitee still owes. */
const OWED_SHARE_STATUSES = ["PENDING", "FAILED", "REJECTED"];

export interface ManualLandingFacts {
  status: string;
  paymentMode: string;
  topUpDeadline: Date | null;
  payment: {
    provider: string;
    status: string;
    amount: number;
    refundedAmount: number;
    stripePaymentIntentId: string | null;
    providerPaymentId: string | null;
    shares: { amount: number; status: string; kind: string; stripePaymentIntentId: string | null }[];
  } | null;
}

export type ManualLandingAssessment =
  | {
      eligible: true;
      /** A promo covered the whole trip: no Stripe charge, so the Stripe fee is 0. */
      free: boolean;
      /** Every Stripe charge that moved money, to read refunds and the fee from. */
      intentIds: string[];
    }
  | { eligible: false; reason: "not_paid" | "collecting" };

/**
 * Whether a booking without a commission record was really paid, so an admin
 * may set its Landing Tripper. Status alone is not enough: money must have been
 * collected (or a promo covered the whole trip), and a split payment must be
 * done collecting.
 */
export function assessManualLanding(trip: ManualLandingFacts): ManualLandingAssessment {
  if (trip.status === "COLLECTING") return { eligible: false, reason: "collecting" };
  if (!PAID_TRIP_STATUSES.includes(trip.status) || !trip.payment) return { eligible: false, reason: "not_paid" };
  const { payment } = trip;
  if (trip.paymentMode === "INDIVIDUAL") {
    const owed = payment.shares.some((s) => s.kind === "ORGANIZER_REMAINDER" && OWED_SHARE_STATUSES.includes(s.status));
    if (trip.topUpDeadline !== null || owed) return { eligible: false, reason: "collecting" };
  }
  if (payment.provider === COMPLIMENTARY_PROVIDER && payment.status === "APPROVED") {
    return { eligible: true, free: true, intentIds: [] };
  }
  const collected = bookingCollected({ paymentMode: trip.paymentMode, payment });
  if (collected.chargedCents <= 0) return { eligible: false, reason: "not_paid" };
  return { eligible: true, free: false, intentIds: collectedIntentIds({ paymentMode: trip.paymentMode, payment }) };
}
