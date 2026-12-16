import type { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Outcomes a later, duplicate, or out-of-order event must never reverse.
 * CANCELLED covers a companion dropped at the deadline: a late charge on their
 * intent must not turn them back into a payer (retries reclaim as PENDING first).
 */
const SETTLED_SHARE_STATUSES: PaymentStatus[] = [
  "APPROVED",
  "COMPLETED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "CHARGEBACK",
  "CANCELLED",
];

/**
 * Applies a Stripe outcome to the companion share that holds `intentId`.
 * Returns false when no share holds it (a replaced or unknown intent). A paid
 * share is never moved back by a replayed or stale event.
 */
export async function settleShareFromStripe(
  intentId: string,
  status: PaymentStatus,
  paidAt?: Date,
): Promise<boolean> {
  const share = await prisma.paymentShare.findUnique({
    where: { stripePaymentIntentId: intentId },
    select: { id: true },
  });
  if (!share) return false;
  await prisma.paymentShare.updateMany({
    where: {
      id: share.id,
      stripePaymentIntentId: intentId,
      status: { notIn: SETTLED_SHARE_STATUSES },
    },
    data: {
      status,
      ...(status === "APPROVED" ? { paidAt: paidAt ?? new Date() } : {}),
    },
  });
  return true;
}

/** The share holding `intentId`, with its trip; null when none does. */
export async function findShareByIntent(intentId: string) {
  return prisma.paymentShare.findUnique({
    where: { stripePaymentIntentId: intentId },
    include: { payment: { include: { tripRequest: true } } },
  });
}

/**
 * Stores the refunded total of one share's charge (major units, as Stripe
 * reported it) and re-derives the booking total as the sum over every share.
 * The payment row is locked first, so two shares refunded at once cannot each
 * write a sum that misses the other. Returns false when a newer read of this
 * share is already stored. Callers never reach Stripe inside this transaction.
 */
export async function recordShareRefundTotal(
  shareId: string,
  paymentId: string,
  total: number,
  readAt: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId} FOR UPDATE`;
    const current = await tx.paymentShare.findUnique({ where: { id: shareId }, select: { refundedAmount: true } });
    const { count } = await tx.paymentShare.updateMany({
      where: { id: shareId, OR: [{ refundSyncedAt: null }, { refundSyncedAt: { lte: readAt } }] },
      data: { refundedAmount: total, refundSyncedAt: readAt },
    });
    if (count === 0) return false;
    const shares = await tx.paymentShare.findMany({ where: { paymentId }, select: { refundedAmount: true } });
    const cents = shares.reduce((sum, s) => sum + Math.round(s.refundedAmount * 100), 0);
    const bookingTotal = cents / 100;
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, select: { refundedAmount: true } });
    const changed = payment?.refundedAmount !== bookingTotal || current?.refundedAmount !== total;
    await tx.payment.updateMany({
      where: { id: paymentId },
      data: { refundedAmount: bookingTotal, ...(changed ? { refundedAt: bookingTotal > 0 ? readAt : null } : {}) },
    });
    return true;
  });
}
