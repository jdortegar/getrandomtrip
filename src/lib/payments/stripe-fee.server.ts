import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { collectedIntentIds } from "@/lib/payments/booking-collected";

/** Fee statuses on `BookingCommissionSnapshot.stripeFeeStatus`. */
export const STRIPE_FEE_STATUS = {
  pending: "PENDING",
  settled: "SETTLED",
  unsupportedCurrency: "UNSUPPORTED_CURRENCY",
} as const;

/** Share statuses that can still be paid (CANCELLED shares were folded or dropped). */
const OWED_SHARE_STATUSES = ["PENDING", "FAILED", "REJECTED"];
const PASS_BATCH_SIZE = 100;

interface BalanceFee {
  currency: string;
  /** Major units of the settlement currency. */
  fee: number;
}

/**
 * The fee Stripe charged for one PaymentIntent, or null while the balance
 * transaction does not exist yet (it can lag the success event).
 */
async function readBalanceFee(stripe: Stripe, intentId: string): Promise<BalanceFee | null> {
  const intent = await stripe.paymentIntents.retrieve(intentId, {
    expand: ["latest_charge.balance_transaction"],
  });
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return null;
  const balance = charge.balance_transaction;
  if (!balance || typeof balance === "string") return null;
  return { currency: balance.currency.toLowerCase(), fee: balance.fee / 100 };
}

const roundCents = (amount: number) => Math.round(amount * 100) / 100;

/**
 * Saves the Stripe fee of a confirmed booking. Safe to run any number of times
 * and concurrently: each charge is stored once, keyed by its PaymentIntent, and
 * the booking total is recomputed from those rows, never incremented.
 *
 * Network calls happen here, never inside a database transaction, and a charge
 * whose fee Stripe cannot report yet is simply retried by the next run. A fee
 * Stripe settled in a currency other than USD is not converted: the booking is
 * marked UNSUPPORTED_CURRENCY instead of storing a wrong number.
 *
 * A split payment is settled only once its collection is closed, so the total
 * covers the shares and every top-up and remainder.
 */
export async function fillStripeFee(tripRequestId: string): Promise<void> {
  const snapshot = await prisma.bookingCommissionSnapshot.findUnique({
    where: { tripRequestId },
    select: {
      id: true,
      stripeFeeStatus: true,
      costs: { select: { stripeFeeManualUsd: true } },
      fees: { select: { stripePaymentIntentId: true } },
      tripRequest: {
        select: {
          paymentMode: true,
          topUpDeadline: true,
          payment: {
            select: {
              status: true,
              stripePaymentIntentId: true,
              providerPaymentId: true,
              shares: { select: { kind: true, status: true, stripePaymentIntentId: true } },
            },
          },
        },
      },
    },
  });
  if (!snapshot || snapshot.stripeFeeStatus !== STRIPE_FEE_STATUS.pending) return;
  // An admin-typed fee is final; settling it from Stripe later would move a commission already shown or paid.
  if (snapshot.costs?.stripeFeeManualUsd != null) return;

  const { payment, paymentMode, topUpDeadline } = snapshot.tripRequest;
  const individual = paymentMode === "INDIVIDUAL";
  const intentIds = collectedIntentIds({ paymentMode, payment });
  const collecting =
    individual &&
    (topUpDeadline !== null ||
      Boolean(payment?.shares.some((s) => s.kind === "ORGANIZER_REMAINDER" && OWED_SHARE_STATUSES.includes(s.status))));

  const known = new Set(snapshot.fees.map((f) => f.stripePaymentIntentId));
  const stripe = getStripe();
  const found: { snapshotId: string; stripePaymentIntentId: string; feeUsd: number | null; currency: string }[] = [];
  for (const intentId of intentIds) {
    if (known.has(intentId)) continue;
    const balance = await readBalanceFee(stripe, intentId);
    if (!balance) continue;
    found.push({
      snapshotId: snapshot.id,
      stripePaymentIntentId: intentId,
      feeUsd: balance.currency === "usd" ? balance.fee : null,
      currency: balance.currency,
    });
  }
  if (found.length > 0) await prisma.bookingStripeFee.createMany({ data: found, skipDuplicates: true });

  const rows = await prisma.bookingStripeFee.findMany({
    where: { snapshotId: snapshot.id },
    select: { stripePaymentIntentId: true, feeUsd: true },
  });
  const saved = new Set(rows.map((r) => r.stripePaymentIntentId));
  const complete = intentIds.length > 0 && !collecting && intentIds.every((id) => saved.has(id));
  const checkedAt = new Date();
  if (!complete) {
    await prisma.bookingCommissionSnapshot.updateMany({
      where: { id: snapshot.id, stripeFeeStatus: STRIPE_FEE_STATUS.pending },
      data: { stripeFeeCheckedAt: checkedAt },
    });
    return;
  }
  const foreignCurrency = rows.some((r) => r.feeUsd === null);
  // Guarded on PENDING: a concurrent run that already settled it wins unchanged.
  await prisma.bookingCommissionSnapshot.updateMany({
    where: { id: snapshot.id, stripeFeeStatus: STRIPE_FEE_STATUS.pending },
    data: foreignCurrency
      ? { stripeFeeStatus: STRIPE_FEE_STATUS.unsupportedCurrency, stripeFeeUsd: null, stripeFeeCheckedAt: checkedAt }
      : {
          stripeFeeStatus: STRIPE_FEE_STATUS.settled,
          stripeFeeUsd: roundCents(rows.reduce((sum, r) => sum + (r.feeUsd ?? 0), 0)),
          stripeFeeCheckedAt: checkedAt,
        },
  });
}

export interface StripeFeePassResult {
  checked: number;
  failed: number;
}

/**
 * Hourly safety net: fills every fee that was not yet available (or failed) when
 * the booking was confirmed. Bookings never wait on it.
 */
export async function runStripeFeePass(): Promise<StripeFeePassResult> {
  const pending = await prisma.bookingCommissionSnapshot.findMany({
    where: {
      stripeFeeStatus: STRIPE_FEE_STATUS.pending,
      NOT: { costs: { is: { stripeFeeManualUsd: { not: null } } } },
    },
    orderBy: { stripeFeeCheckedAt: { sort: "asc", nulls: "first" } },
    take: PASS_BATCH_SIZE,
    select: { tripRequestId: true },
  });
  const result: StripeFeePassResult = { checked: pending.length, failed: 0 };
  for (const { tripRequestId } of pending) {
    try {
      await fillStripeFee(tripRequestId);
    } catch (error) {
      result.failed++;
      console.error("[fees] Stripe fee not saved; retrying next run:", tripRequestId, error);
    }
  }
  return result;
}
