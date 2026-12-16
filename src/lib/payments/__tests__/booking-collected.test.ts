import { describe, expect, it } from "vitest";
import { bookingCollected, collectedIntentIds } from "../booking-collected";

const share = (amount: number, status: string, kind = "SHARE") => ({ amount, status, kind });

describe("bookingCollected", () => {
  it("TOTAL mode: the payment amount once it is approved", () => {
    expect(bookingCollected({ paymentMode: "TOTAL", payment: { amount: 1234.56, status: "APPROVED", refundedAmount: 0, shares: [] } })).toEqual({
      chargedCents: 123456, refundsCents: 0, refundNotRecorded: false,
    });
  });

  it("TOTAL mode: a payment that never settled collected nothing", () => {
    expect(bookingCollected({ paymentMode: "TOTAL", payment: { amount: 500, status: "PENDING", refundedAmount: 0, shares: [] } }).chargedCents).toBe(0);
  });

  it("INDIVIDUAL mode: the sum of settled shares, top-ups and remainders, ignoring unpaid and cancelled ones", () => {
    const r = bookingCollected({
      paymentMode: "INDIVIDUAL",
      payment: {
        amount: 9999, status: "APPROVED", refundedAmount: 0,
        shares: [
          share(300.1, "APPROVED"), share(300.1, "APPROVED"), share(50.05, "COMPLETED", "TOP_UP"),
          share(40, "APPROVED", "ORGANIZER_REMAINDER"),
          share(300, "PENDING"), share(300, "CANCELLED"), share(300, "FAILED"),
        ],
      },
    });
    expect(r.chargedCents).toBe(30010 + 30010 + 5005 + 4000);
  });

  it("uses the recorded refunded amount, in cents, for both modes", () => {
    const base = { amount: 100, status: "PARTIALLY_REFUNDED", refundedAmount: 12.34 };
    expect(bookingCollected({ paymentMode: "TOTAL", payment: { ...base, shares: [] } })).toMatchObject({ chargedCents: 10000, refundsCents: 1234, refundNotRecorded: false });
    expect(bookingCollected({ paymentMode: "INDIVIDUAL", payment: { ...base, shares: [share(100, "PARTIALLY_REFUNDED")] } })).toMatchObject({ chargedCents: 10000, refundsCents: 1234 });
  });

  it("flags a refunded status whose amount was never recorded instead of guessing it", () => {
    const r = bookingCollected({ paymentMode: "TOTAL", payment: { amount: 100, status: "REFUNDED", refundedAmount: 0, shares: [] } });
    expect(r).toEqual({ chargedCents: 10000, refundsCents: 0, refundNotRecorded: true });
  });

  it("no payment row collected nothing", () => {
    expect(bookingCollected({ paymentMode: "TOTAL", payment: null })).toEqual({ chargedCents: 0, refundsCents: 0, refundNotRecorded: false });
  });
});

describe("collectedIntentIds", () => {
  const pay = (over: object = {}) => ({
    status: "APPROVED",
    stripePaymentIntentId: null as string | null,
    providerPaymentId: null as string | null,
    shares: [] as { status: string; stripePaymentIntentId: string | null }[],
    ...over,
  });

  it("TOTAL: uses the indexed intent id", () => {
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: pay({ stripePaymentIntentId: "pi_1" }) })).toEqual(["pi_1"]);
  });

  it("TOTAL: an older payment that keeps its Stripe id only in providerPaymentId still has one", () => {
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: pay({ providerPaymentId: "pi_old" }) })).toEqual(["pi_old"]);
  });

  it("TOTAL: a provider id that is not a Stripe PaymentIntent is ignored, and so is a complimentary booking", () => {
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: pay({ providerPaymentId: "mp-123" }) })).toEqual([]);
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: null })).toEqual([]);
  });

  it("TOTAL: a refunded charge still counts, an unpaid one does not", () => {
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: pay({ status: "PARTIALLY_REFUNDED", stripePaymentIntentId: "pi_1" }) })).toEqual(["pi_1"]);
    expect(collectedIntentIds({ paymentMode: "TOTAL", payment: pay({ status: "PENDING", stripePaymentIntentId: "pi_1" }) })).toEqual([]);
  });

  it("INDIVIDUAL: one id per collected share, skipping cancelled and unpaid shares", () => {
    const payment = pay({
      stripePaymentIntentId: "pi_ignored",
      shares: [
        { status: "APPROVED", stripePaymentIntentId: "pi_a" },
        { status: "REFUNDED", stripePaymentIntentId: "pi_b" },
        { status: "CANCELLED", stripePaymentIntentId: "pi_c" },
        { status: "PENDING", stripePaymentIntentId: null },
      ],
    });
    expect(collectedIntentIds({ paymentMode: "INDIVIDUAL", payment })).toEqual(["pi_a", "pi_b"]);
  });
});
