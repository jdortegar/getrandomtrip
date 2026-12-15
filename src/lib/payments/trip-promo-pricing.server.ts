import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { resolveCountryCode } from "@/lib/geo/countryNameToCode";
import {
  evaluatePromoRules,
  promoErrorCode,
  promoMetadataRules,
} from "@/lib/payments/promo-rules";
import { SETTLED_PAYMENT_STATUSES } from "@/lib/payments/settledStatuses";
import type { TripDiscount } from "@/lib/payments/split-shares";
import type { PromoErrorCode, PromoRejectionReason } from "@/types/payments";

/** Fallback API messages; the checkout UI localizes by `errorCode`. */
const PROMO_RULE_MESSAGES: Record<PromoRejectionReason, string> = {
  already_used: "You have already used this promo code",
  country_not_allowed: "This promo code is not valid for your trip's departure country",
  expired: "This promo code has expired",
  first_time_only: "This promo code is only valid on your first purchase",
  max_redemptions_reached: "This promo code has reached its usage limit",
  minimum_amount: "Your trip does not reach this promo code's minimum amount",
};

/** Enforces the promotion code rules Stripe would apply on redemption. Counts
 * exclude this trip so re-quoting a code already applied here never rejects it.
 * Coupon-level `max_redemptions` is not enforced: payments only record the
 * promotion code, not every code that shares the coupon. */
async function checkPromoRules(params: {
  amountCents: number;
  tripOriginCountry: string | null;
  coupon: Stripe.Coupon;
  promotion: Stripe.PromotionCode;
  tripId: string;
  userId: string;
}) {
  const { coupon, promotion, tripId, userId } = params;
  const restrictions: Partial<Stripe.PromotionCode.Restrictions> =
    promotion.restrictions ?? {};
  const settled = {
    status: { in: SETTLED_PAYMENT_STATUSES },
    tripRequestId: { not: tripId },
  };
  const byCode = { ...settled, stripePromotionCodeId: promotion.id };
  const metadata = promoMetadataRules(promotion.metadata);
  const [codeRedemptions, userCodeUses, userSettledPayments] = await Promise.all([
    promotion.max_redemptions != null
      ? prisma.payment.count({ where: byCode })
      : 0,
    metadata.reusable ? 0 : prisma.payment.count({ where: { ...byCode, userId } }),
    restrictions.first_time_transaction
      ? prisma.payment.count({ where: { ...settled, userId } })
      : 0,
  ]);
  return evaluatePromoRules({
    amountCents: params.amountCents,
    tripOriginCountry: params.tripOriginCountry,
    codeRedemptions,
    coupon: { redeem_by: coupon.redeem_by ?? null },
    currency: "usd",
    nowSeconds: Math.floor(Date.now() / 1000),
    promotion: {
      expires_at: promotion.expires_at ?? null,
      max_redemptions: promotion.max_redemptions ?? null,
      metadata,
      restrictions: {
        currency_options: restrictions.currency_options,
        first_time_transaction: Boolean(restrictions.first_time_transaction),
        minimum_amount: restrictions.minimum_amount ?? null,
        minimum_amount_currency: restrictions.minimum_amount_currency ?? null,
      },
    },
    userCodeUses,
    userSettledPayments,
  });
}

export type TripPromoPricing =
  | {
      ok: true;
      promotion: Stripe.PromotionCode;
      promoCodeId: string;
      /** Major units (USD) taken off the trip total. */
      discount: number;
      tripDiscount: TripDiscount;
      /** Trip total after the discount, in cents. No payment minimum applied. */
      discountedTripCents: number;
    }
  | { ok: false; error: string; errorCode?: PromoErrorCode };

/** Validates a promo code for a trip and prices the trip with it. The single
 * source of promo rules and the discounted total, shared by the checkout quote
 * and any other server step that must agree with it. The Stripe payment
 * minimum is the caller's concern: `discountedTripCents` can be 0. */
export async function priceTripWithPromo(params: {
  stripe: Stripe;
  tripId: string;
  userId: string;
  /** The trip's origin country as stored (name or code). */
  tripOriginCountry: string | null;
  /** Server-computed trip total before any discount, in major units. */
  totalTrip: number;
  /** Normalized promotion code text. */
  code: string;
}): Promise<TripPromoPricing> {
  const { stripe, tripId, userId, totalTrip, code } = params;
  const promotion = (
    await stripe.promotionCodes.list({ code, active: true, limit: 1 })
  ).data[0];
  if (!promotion) return { ok: false, error: "Invalid or expired promo code" };
  const ref = promotion.promotion.coupon;
  if (!ref) return { ok: false, error: "Unsupported promo code" };
  const coupon =
    typeof ref === "string"
      ? await stripe.coupons.retrieve(ref)
      : (ref as Stripe.Coupon);
  if (!coupon.valid)
    return { ok: false, error: "This promo code is no longer valid" };
  const rules = await checkPromoRules({
    amountCents: Math.round(totalTrip * 100),
    tripOriginCountry: resolveCountryCode(params.tripOriginCountry),
    coupon,
    promotion,
    tripId,
    userId,
  });
  if (!rules.ok)
    return {
      ok: false,
      error: PROMO_RULE_MESSAGES[rules.reason],
      errorCode: promoErrorCode(rules.reason),
    };
  const discount = coupon.percent_off
    ? (totalTrip * coupon.percent_off) / 100
    : (coupon.amount_off ?? 0) / 100;
  return {
    ok: true,
    promotion,
    promoCodeId: promotion.id,
    discount,
    tripDiscount: coupon.percent_off
      ? { percentOff: coupon.percent_off }
      : { amountOffUsd: (coupon.amount_off ?? 0) / 100 },
    discountedTripCents: Math.round((totalTrip - Math.min(discount, totalTrip)) * 100),
  };
}
