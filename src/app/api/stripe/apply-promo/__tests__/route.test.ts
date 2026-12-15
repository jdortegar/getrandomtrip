import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db/tripRequest", () => ({ revertExpiredPendingPayment: vi.fn() }));
vi.mock("@/lib/db/payment", () => ({ upsertPaymentForTripCheckout: vi.fn() }));
vi.mock("@/lib/helpers/payment-totals", () => ({ calculatePaymentTotals: vi.fn() }));
vi.mock("@/lib/data/traveler-types", () => ({ applyPaxMultiplier: vi.fn((base: number) => base) }));
vi.mock("@/lib/pricing/resolve-base-price", () => ({ resolveBasePricePerPerson: vi.fn() }));
vi.mock("@/lib/pricing/tripper-price-overrides.server", () => ({ loadTripperPriceOverrides: vi.fn() }));

const stripeMock = {
  promotionCodes: { list: vi.fn() },
  coupons: { retrieve: vi.fn() },
  paymentIntents: { retrieve: vi.fn(), create: vi.fn(), cancel: vi.fn() },
};
vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn(() => stripeMock) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    tripRequest: { findUnique: vi.fn(), update: vi.fn() },
    payment: { count: vi.fn() },
  },
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { revertExpiredPendingPayment } from "@/lib/db/tripRequest";
import { upsertPaymentForTripCheckout } from "@/lib/db/payment";
import { calculatePaymentTotals } from "@/lib/helpers/payment-totals";
import { resolveBasePricePerPerson } from "@/lib/pricing/resolve-base-price";
import { loadTripperPriceOverrides } from "@/lib/pricing/tripper-price-overrides.server";

type RouteModule = typeof import("../route");

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/stripe/apply-promo", {
    method: "POST",
    body: JSON.stringify({ tripId: "trip-1", ...body }),
  }) as unknown as import("next/server").NextRequest;
}

function trip(overrides: Record<string, unknown> = {}) {
  return {
    id: "trip-1",
    userId: "buyer-1",
    status: "PENDING_PAYMENT",
    payment: null,
    type: "couple",
    level: "essenza",
    pax: 2,
    addons: [],
    avoidDestinations: [],
    nights: 3,
    startDate: new Date("2099-01-01"),
    endDate: new Date("2099-01-04"),
    originCountry: "Argentina",
    originCity: "Buenos Aires",
    travelers: [],
    ...overrides,
  };
}

function promotion(coupon: Record<string, unknown>) {
  return {
    id: "promo_1",
    code: "GIFT",
    max_redemptions: null,
    expires_at: null,
    metadata: {},
    restrictions: {},
    promotion: { coupon: { valid: true, redeem_by: null, ...coupon } },
  };
}

describe("POST /api/stripe/apply-promo — free total", () => {
  let POST: RouteModule["POST"];

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "buyer-1", email: "buyer@example.com" } });
    vi.mocked(loadTripperPriceOverrides).mockResolvedValue(null as never);
    vi.mocked(resolveBasePricePerPerson).mockReturnValue({ offered: true, price: 100, source: "catalog" } as never);
    vi.mocked(calculatePaymentTotals).mockReturnValue({ totalTrip: 200 } as never);
    vi.mocked(revertExpiredPendingPayment).mockImplementation(async (t: { status: string }) => t.status as never);
    vi.mocked(upsertPaymentForTripCheckout).mockResolvedValue(undefined);
    vi.mocked(prisma.payment.count).mockResolvedValue(0);
    stripeMock.paymentIntents.cancel.mockResolvedValue({ id: "pi_old", status: "canceled" });
    stripeMock.paymentIntents.create.mockResolvedValue({ id: "pi_new", client_secret: "secret_new" });
    POST = (await import("../route")).POST;
  });

  it.each([
    ["a 100% code", { percent_off: 100 }],
    ["a fixed-amount code larger than the trip", { amount_off: 50000 }],
  ])("quotes USD 0 with no client secret for %s", async (_label, coupon) => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(trip() as never);
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion(coupon)] });
    const response = await POST(makeRequest({ promoCode: "gift" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ total: 0, tripTotal: 0, discountAmount: 200, code: "GIFT", paymentMode: "TOTAL" });
    expect(body.clientSecret).toBeNull();
    expect(stripeMock.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("leaves the pending Payment without an intent and records the code for confirmation", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(trip() as never);
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 100 })] });
    await POST(makeRequest({ promoCode: "GIFT" }));
    expect(upsertPaymentForTripCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 0,
        stripePaymentIntentId: null,
        promo: { code: "GIFT", promotionCodeId: "promo_1", discountUsd: 200 },
      }),
    );
  });

  it("keeps the code of a free quote when a later refresh sends no promoCode", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      trip({
        payment: { id: "pay-1", status: "PENDING", stripePaymentIntentId: null, promoCode: "GIFT", stripePromotionCodeId: "promo_1" },
      }) as never,
    );
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 100 })] });
    const { POST: refresh } = await import("../../payment-intent/route");
    const response = await refresh(
      new Request("http://localhost/api/stripe/payment-intent", {
        method: "POST",
        body: JSON.stringify({ tripId: "trip-1" }),
      }) as unknown as import("next/server").NextRequest,
    );
    expect(await response.json()).toMatchObject({ code: "GIFT", total: 0 });
    expect(upsertPaymentForTripCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ promo: { code: "GIFT", promotionCodeId: "promo_1", discountUsd: 200 } }),
    );
  });

  it("cancels a live PaymentIntent for the trip", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      trip({ payment: { id: "pay-1", status: "PENDING", stripePaymentIntentId: "pi_old" } }) as never,
    );
    stripeMock.paymentIntents.retrieve.mockResolvedValue({ id: "pi_old", status: "requires_payment_method", metadata: {} });
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 100 })] });
    const response = await POST(makeRequest({ promoCode: "GIFT" }));
    expect(response.status).toBe(200);
    expect(stripeMock.paymentIntents.cancel).toHaveBeenCalledWith("pi_old");
  });

  it.each(["processing", "succeeded", "requires_capture"])("still refuses when the intent is %s", async (status) => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      trip({ payment: { id: "pay-1", status: "PENDING", stripePaymentIntentId: "pi_old" } }) as never,
    );
    stripeMock.paymentIntents.retrieve.mockResolvedValue({ id: "pi_old", status, metadata: {} });
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 100 })] });
    const response = await POST(makeRequest({ promoCode: "GIFT" }));
    expect(response.status).toBe(409);
    expect(stripeMock.paymentIntents.cancel).not.toHaveBeenCalled();
    expect(upsertPaymentForTripCheckout).not.toHaveBeenCalled();
  });

  it("forces TOTAL mode when the buyer asked to pay individually", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      trip({
        type: "group",
        pax: 3,
        paxDetails: { adults: 3, minors: 0, rooms: 2 },
        paymentMode: "INDIVIDUAL",
      }) as never,
    );
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 100 })] });
    const response = await POST(
      makeRequest({
        promoCode: "GIFT",
        paymentMode: "INDIVIDUAL",
        companionEmails: ["a@example.com", "b@example.com"],
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ paymentMode: "TOTAL", total: 0 });
    const call = vi.mocked(upsertPaymentForTripCheckout).mock.calls[0][0];
    expect(call).not.toHaveProperty("split");
    // The previous INDIVIDUAL mode lets persistence drop the unpaid shares and companion rows.
    expect(call).toMatchObject({ previousPaymentMode: "INDIVIDUAL", amount: 0 });
  });

  it("keeps the USD 0.50 minimum for a code that leaves a balance", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(trip() as never);
    // 99.9% off a USD 200 trip leaves 20 cents, below Stripe's minimum.
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ percent_off: 99.9 })] });
    const response = await POST(makeRequest({ promoCode: "ALMOST" }));
    const body = await response.json();
    expect(body).toMatchObject({ total: 0.5, clientSecret: "secret_new" });
    expect(stripeMock.paymentIntents.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 50 }));
  });
});
