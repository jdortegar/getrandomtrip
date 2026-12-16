import { getStripe } from "@/lib/stripe";
import { findRefundTarget, recordPaymentRefundTotal } from "@/lib/db/payment";
import { recordShareRefundTotal } from "@/lib/db/paymentShare";

const MAX_READS = 3;
/** The money never left, or came back to our Stripe balance. */
const DEAD_REFUND_STATUSES = ["failed", "canceled"];

export type RefundSyncResult = "recorded" | "unknown" | "skipped";

/**
 * Records what Stripe says one charge has refunded so far, for the booking
 * that holds its PaymentIntent. The total adds up the refunds Stripe lists for
 * the intent, leaving out failed and cancelled ones; Stripe does not document
 * whether `charge.amount_refunded` drops when a refund fails. Event amounts are
 * never used, so repeated, concurrent, out-of-order, failed and cancelled
 * refunds all end at the same number. Each read is stamped with the moment it
 * started; a write that loses to a newer stamp reads again, which makes the
 * last stored value the freshest read. Stripe is never called inside a
 * database transaction. Only the refund fields are written.
 *
 * Throws on a temporary failure, so the webhook answers 500 and Stripe retries.
 */
export async function syncRefundsForIntent(intentId: string): Promise<RefundSyncResult> {
  const target = await findRefundTarget(intentId);
  if (!target) {
    console.error("Stripe refund: no payment or share holds this intent", { intentId });
    return "unknown";
  }
  for (let attempt = 0; attempt < MAX_READS; attempt += 1) {
    const readAt = new Date();
    let cents = 0;
    for await (const refund of getStripe().refunds.list({ payment_intent: intentId, limit: 100 })) {
      if (DEAD_REFUND_STATUSES.includes(refund.status ?? "")) continue;
      if (refund.currency.toLowerCase() !== "usd") {
        console.error("Stripe refund: not in USD, left unrecorded", { intentId, currency: refund.currency });
        return "skipped";
      }
      cents += refund.amount;
    }
    const total = cents / 100;
    const stored =
      target.kind === "share"
        ? await recordShareRefundTotal(target.shareId, target.paymentId, total, readAt)
        : await recordPaymentRefundTotal(target.paymentId, total, readAt);
    if (stored) return "recorded";
  }
  throw new Error(`Refund total for ${intentId} kept losing to newer reads`);
}
