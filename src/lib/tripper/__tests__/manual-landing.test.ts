import { describe, expect, it } from "vitest";
import { assessManualLanding } from "../manual-landing";

const total = (over: object = {}) => ({
  status: "CONFIRMED",
  paymentMode: "TOTAL",
  topUpDeadline: null as Date | null,
  payment: {
    provider: "stripe",
    status: "APPROVED",
    amount: 1136,
    refundedAmount: 0,
    stripePaymentIntentId: "pi_1" as string | null,
    providerPaymentId: null as string | null,
    shares: [] as { amount: number; status: string; kind: string; stripePaymentIntentId: string | null }[],
  } as Record<string, unknown> | null,
  ...over,
});
const withPayment = (payment: object) => total({ payment: { ...total().payment, ...payment } });

describe("assessManualLanding", () => {
  it.each(["CONFIRMED", "REVEALED", "COMPLETED"])("a %s booking with a settled payment qualifies", (status) => {
    expect(assessManualLanding(total({ status }) as never)).toEqual({ eligible: true, free: false, intentIds: ["pi_1"] });
  });

  it.each(["DRAFT", "SAVED", "PENDING_PAYMENT", "CANCELLED"])("a %s trip is not paid", (status) => {
    expect(assessManualLanding(total({ status }) as never)).toEqual({ eligible: false, reason: "not_paid" });
  });

  it("a trip still collecting its split payment does not qualify", () => {
    expect(assessManualLanding(total({ status: "COLLECTING" }) as never)).toEqual({ eligible: false, reason: "collecting" });
  });

  it.each(["PENDING", "PROCESSING", "FAILED", "CANCELLED"])("a confirmed-looking trip whose payment is %s is not paid", (status) => {
    expect(assessManualLanding(withPayment({ status }) as never)).toEqual({ eligible: false, reason: "not_paid" });
  });

  it("a trip with no payment at all is not paid", () => {
    expect(assessManualLanding(total({ payment: null }) as never)).toEqual({ eligible: false, reason: "not_paid" });
  });

  it.each(["PARTIALLY_REFUNDED", "REFUNDED", "COMPLETED"])("a %s payment really was paid", (status) => {
    expect(assessManualLanding(withPayment({ status }) as never)).toMatchObject({ eligible: true });
  });

  it("a complimentary booking qualifies as free, with no charge to look up", () => {
    expect(assessManualLanding(withPayment({ provider: "complimentary", amount: 0, stripePaymentIntentId: null }) as never)).toEqual({
      eligible: true, free: true, intentIds: [],
    });
  });

  it("a zero payment that is not complimentary collected nothing", () => {
    expect(assessManualLanding(withPayment({ amount: 0 }) as never)).toEqual({ eligible: false, reason: "not_paid" });
  });

  it("an older payment with its Stripe id only in providerPaymentId keeps that id", () => {
    expect(assessManualLanding(withPayment({ stripePaymentIntentId: null, providerPaymentId: "pi_old" }) as never)).toMatchObject({
      eligible: true, intentIds: ["pi_old"],
    });
  });

  it("a paid booking with no Stripe id at all qualifies and has no charge ids", () => {
    expect(assessManualLanding(withPayment({ stripePaymentIntentId: null }) as never)).toEqual({ eligible: true, free: false, intentIds: [] });
  });

  describe("INDIVIDUAL mode", () => {
    const split = (shares: object[], over: object = {}) =>
      total({ paymentMode: "INDIVIDUAL", payment: { ...total().payment, shares }, ...over });
    const approved = { amount: 500, status: "APPROVED", kind: "SHARE", stripePaymentIntentId: "pi_a" };

    it("qualifies when its shares were collected, one charge per share", () => {
      const shares = [approved, { ...approved, stripePaymentIntentId: "pi_b" }];
      expect(assessManualLanding(split(shares) as never)).toEqual({ eligible: true, free: false, intentIds: ["pi_a", "pi_b"] });
    });

    it("does not qualify while the top-up grace period is open", () => {
      expect(assessManualLanding(split([approved], { topUpDeadline: new Date() }) as never)).toEqual({ eligible: false, reason: "collecting" });
    });

    it("does not qualify while an organizer remainder is still owed", () => {
      const owed = { amount: 50, status: "PENDING", kind: "ORGANIZER_REMAINDER", stripePaymentIntentId: null };
      expect(assessManualLanding(split([approved, owed]) as never)).toEqual({ eligible: false, reason: "collecting" });
    });

    it("does not qualify when no share was collected", () => {
      expect(assessManualLanding(split([{ ...approved, status: "PENDING" }]) as never)).toEqual({ eligible: false, reason: "not_paid" });
    });
  });
});
