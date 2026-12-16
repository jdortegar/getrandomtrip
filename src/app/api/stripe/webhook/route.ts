import { isProductionDeployment } from "@/lib/deployment";
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { promoAttributionFromMetadata, updatePaymentFromStripeWebhook } from "@/lib/db/payment";
import type { UpdatePaymentData } from "@/lib/db/payment";
import { settleShareFromStripe } from "@/lib/db/paymentShare";
import { syncRefundsForIntent } from "@/lib/payments/refund-sync.server";

// Only maps statuses produced by the three events we handle.
// payment_intent.processing is intentionally omitted — we don't subscribe to that event.
const STRIPE_STATUS_MAP: Record<string, UpdatePaymentData["status"]> = {
  succeeded: "APPROVED",
  canceled: "CANCELLED",
  requires_payment_method: "FAILED",
  requires_action: "PENDING",
  requires_confirmation: "PENDING",
};

const SHARE_INTENT_KINDS = ["SHARE", "TOP_UP", "ORGANIZER_REMAINDER"];

export async function POST(request: NextRequest) {
  const stripe = getStripe();
  // Must read raw text — request.json() corrupts the body and breaks signature verification
  const body = await request.text();
  const sig = request.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (
    !isProductionDeployment() &&
    (event.livemode || (event.data.object as { livemode?: boolean }).livemode)
  ) {
    return NextResponse.json(
      { error: "Live Stripe events are disabled" },
      { status: 400 },
    );
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
      case "payment_intent.payment_failed":
      case "payment_intent.canceled": {
        const intent = event.data.object as Stripe.PaymentIntent;
        const newStatus = STRIPE_STATUS_MAP[intent.status] ?? "PENDING";
        // Share intents (companion shares, top-ups, organizer remainders) settle
        // their own share, never the trip Payment.
        if (SHARE_INTENT_KINDS.includes(intent.metadata?.kind ?? "")) {
          const settled = await settleShareFromStripe(
            intent.id,
            newStatus ?? "PENDING",
            intent.status === "succeeded" ? new Date(intent.created * 1000) : undefined,
          );
          if (!settled) console.error("Stripe webhook: no matching share", { eventType: event.type, intentId: intent.id });
          break;
        }
        // Checkout writes "" when no promo applies; only a settled intent is attributed.
        const succeeded = intent.status === "succeeded";
        const updateData: UpdatePaymentData = {
          ...(succeeded ? promoAttributionFromMetadata(intent.metadata) : {}),
          status: newStatus,
          providerPaymentId: intent.id,
          stripePaymentIntentId: intent.id,
          // Use Stripe's settlement timestamp, not server clock
          paidAt:
            intent.status === "succeeded"
              ? new Date(intent.created * 1000)
              : undefined,
        };
        await updatePaymentFromStripeWebhook(intent.id, updateData, event, intent.livemode === true);
        break;
      }
      // Refunds are made by hand in the Stripe dashboard. Each event only says
      // "something changed on this intent": the total is re-read from Stripe, so
      // a later failed or cancelled refund lowers it again.
      case "refund.created":
      case "refund.updated":
      case "refund.failed": {
        const { payment_intent: ref } = event.data.object as Stripe.Refund;
        const intentId = typeof ref === "string" ? ref : ref?.id;
        if (!intentId) {
          console.error("Stripe webhook: refund event without a PaymentIntent", { eventType: event.type });
          break;
        }
        await syncRefundsForIntent(intentId);
        break;
      }
      default:
        // Not an event we act on — still return 200 so Stripe doesn't retry
        break;
    }
  } catch (error) {
    const isNotFound =
      error instanceof Error && error.message.includes("Payment not found");

    if (isNotFound) {
      // Permanent mismatch — retrying won't help (payment was never created on our side)
      console.error("Stripe webhook: no matching payment row", {
        eventType: event.type,
        error,
      });
      return NextResponse.json({ received: true });
    }

    // Transient error (DB timeout, etc.) — return 500 so Stripe retries
    console.error("Stripe webhook processing error:", {
      eventType: event.type,
      error,
    });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
