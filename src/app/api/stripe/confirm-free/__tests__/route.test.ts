import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/email", () => ({
  sendBookingConfirmed: vi.fn(),
  sendAdminNewBooking: vi.fn(),
}));
vi.mock("@/lib/helpers/payment-totals", () => ({ calculatePaymentTotals: vi.fn() }));
vi.mock("@/lib/data/traveler-types", () => ({ applyPaxMultiplier: vi.fn((base: number) => base) }));
vi.mock("@/lib/pricing/resolve-base-price", () => ({ resolveBasePricePerPerson: vi.fn() }));
vi.mock("@/lib/pricing/tripper-price-overrides.server", () => ({ loadTripperPriceOverrides: vi.fn() }));

vi.mock("@/lib/tripper/booking-freeze.server", () => ({ freezeBookingCommission: vi.fn() }));
import { freezeBookingCommission } from "@/lib/tripper/booking-freeze.server";

const stripeMock = {
  promotionCodes: { list: vi.fn() },
  coupons: { retrieve: vi.fn() },
  paymentIntents: { create: vi.fn() },
};
vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn(() => stripeMock) }));

const tx = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  tripRequest: { updateMany: vi.fn(), findUnique: vi.fn() },
  payment: { updateMany: vi.fn(), count: vi.fn() },
  paymentShare: { deleteMany: vi.fn() },
  saleNotificationDelivery: { create: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    tripRequest: { findUnique: vi.fn() },
    payment: { count: vi.fn() },
    $transaction: vi.fn((fn: (client: unknown) => unknown) => fn(tx)),
  },
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { sendAdminNewBooking, sendBookingConfirmed } from "@/lib/email";
import { calculatePaymentTotals } from "@/lib/helpers/payment-totals";
import { resolveBasePricePerPerson } from "@/lib/pricing/resolve-base-price";
import { loadTripperPriceOverrides } from "@/lib/pricing/tripper-price-overrides.server";

type RouteModule = typeof import("../route");

function makeRequest(body: unknown = { tripId: "trip-1" }) {
  return new Request("http://localhost/api/stripe/confirm-free", {
    method: "POST",
    body: JSON.stringify(body),
  }) as unknown as import("next/server").NextRequest;
}

function freeTrip(overrides: Record<string, unknown> = {}) {
  return {
    id: "trip-1",
    userId: "buyer-1",
    status: "PENDING_PAYMENT",
    paymentMode: "TOTAL",
    payment: {
      id: "pay-1",
      provider: "stripe",
      status: "PENDING",
      stripePaymentIntentId: null,
      promoCode: "GIFT",
      stripePromotionCodeId: "promo_1",
    },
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

function promotion(overrides: Record<string, unknown> = {}, coupon: Record<string, unknown> = { percent_off: 100 }) {
  return {
    id: "promo_1",
    code: "GIFT",
    max_redemptions: null,
    expires_at: null,
    metadata: {},
    restrictions: {},
    promotion: { coupon: { valid: true, redeem_by: null, ...coupon } },
    ...overrides,
  };
}

describe("POST /api/stripe/confirm-free", () => {
  let POST: RouteModule["POST"];

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation(((fn: (client: unknown) => unknown) => fn(tx)) as never);
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "buyer-1", email: "buyer@example.com" } });
    vi.mocked(loadTripperPriceOverrides).mockResolvedValue(null as never);
    vi.mocked(resolveBasePricePerPerson).mockReturnValue({ offered: true, price: 100, source: "catalog" } as never);
    vi.mocked(calculatePaymentTotals).mockReturnValue({ totalTrip: 200 } as never);
    tx.payment.count.mockResolvedValue(0);
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(freeTrip() as never);
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion()] });
    tx.tripRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    vi.mocked(freezeBookingCommission).mockResolvedValue(true);
    POST = (await import("../route")).POST;
  });

  function expectNothingWritten() {
    expect(tx.tripRequest.updateMany).not.toHaveBeenCalled();
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(sendBookingConfirmed).not.toHaveBeenCalled();
    expect(sendAdminNewBooking).not.toHaveBeenCalled();
  }

  it("settles a former INDIVIDUAL trip as TOTAL with no deadlines, shares or companion mails", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(freeTrip({ paymentMode: "INDIVIDUAL" }) as never);
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(tx.tripRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "CONFIRMED",
          paymentMode: "TOTAL",
          paymentDeadline: null,
          topUpDeadline: null,
        }),
      }),
    );
    expect(tx.paymentShare.deleteMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ paymentId: "pay-1" }) }));
  });

  it("freezes the roles with a fee of 0 inside the confirming transaction", async () => {
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(freezeBookingCommission).toHaveBeenCalledOnce();
    expect(freezeBookingCommission).toHaveBeenCalledWith(tx, "trip-1", { free: true });
    expect(tx.payment.updateMany.mock.invocationCallOrder[0])
      .toBeLessThan(vi.mocked(freezeBookingCommission).mock.invocationCallOrder[0]);
  });

  it("does not freeze when the claim is lost or another confirmation already won", async () => {
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    await POST(makeRequest());
    expect(freezeBookingCommission).not.toHaveBeenCalled();

    tx.tripRequest.updateMany.mockResolvedValue({ count: 0 });
    tx.tripRequest.findUnique.mockResolvedValue(null);
    await POST(makeRequest());
    expect(freezeBookingCommission).not.toHaveBeenCalled();
  });

  it("confirms the trip and records a complimentary approved payment", async () => {
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ confirmed: true, tripId: "trip-1" });
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "pay-1" }),
        data: expect.objectContaining({
          provider: "complimentary",
          amount: 0,
          currency: "USD",
          status: "APPROVED",
          stripePaymentIntentId: null,
          promoCode: "GIFT",
          stripePromotionCodeId: "promo_1",
          promoDiscountUsd: 200,
        }),
      }),
    );
    expect(tx.tripRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "CONFIRMED", paymentMode: "TOTAL" }) }),
    );
    expect(stripeMock.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("serializes on the promotion code id before validating and writing", async () => {
    await POST(makeRequest());
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = tx.$executeRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    expect(strings.join("?")).toContain("pg_advisory_xact_lock");
    expect(values).toEqual(["promo_1"]);
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(tx.tripRequest.updateMany.mock.invocationCallOrder[0]);
  });

  it("keeps Stripe lookups out of the locked transaction and counts redemptions on the transaction client", async () => {
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({ max_redemptions: 5 })] });
    await POST(makeRequest());
    expect(stripeMock.promotionCodes.list.mock.invocationCallOrder[0]).toBeLessThan(
      tx.$executeRaw.mock.invocationCallOrder[0],
    );
    expect(tx.payment.count).toHaveBeenCalled();
    expect(prisma.payment.count).not.toHaveBeenCalled();
  });

  it("only claims a payment that is still the free quote (no live intent, same code)", async () => {
    await POST(makeRequest());
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "pay-1", stripePaymentIntentId: null, promoCode: "GIFT" }),
      }),
    );
  });

  it("answers 409 and leaves the trip unconfirmed when another tab re-quoted the payment", async () => {
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    const response = await POST(makeRequest());
    expect(response.status).toBe(409);
    expect(sendBookingConfirmed).not.toHaveBeenCalled();
  });

  it("never deletes a share that is already paid", async () => {
    await POST(makeRequest());
    expect(tx.paymentShare.deleteMany).toHaveBeenCalledWith({
      where: { paymentId: "pay-1", status: { in: ["PENDING", "FAILED", "CANCELLED", "REJECTED"] } },
    });
  });

  it("sends the buyer and admin emails once after the commit, and no sale notification", async () => {
    await POST(makeRequest());
    expect(sendBookingConfirmed).toHaveBeenCalledTimes(1);
    expect(sendBookingConfirmed).toHaveBeenCalledWith("trip-1", "buyer-1");
    expect(sendAdminNewBooking).toHaveBeenCalledTimes(1);
    expect(sendAdminNewBooking).toHaveBeenCalledWith("trip-1", "buyer-1");
    expect(tx.saleNotificationDelivery.create).not.toHaveBeenCalled();
  });

  it("rejects an unauthenticated user", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null);
    expect((await POST(makeRequest())).status).toBe(401);
    expectNothingWritten();
  });

  it("rejects a user who does not own the trip", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(freeTrip({ userId: "someone-else" }) as never);
    expect((await POST(makeRequest())).status).toBe(403);
    expectNothingWritten();
  });

  it("rejects a code that now leaves a balance", async () => {
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promotion({}, { percent_off: 50 })] });
    const response = await POST(makeRequest());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ errorCode: "TOTAL_NOT_ZERO" });
    expectNothingWritten();
  });

  it("rejects a trip whose total was never brought to zero by a code", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      freeTrip({ payment: { id: "pay-1", provider: "stripe", status: "PENDING", promoCode: null, stripePromotionCodeId: null } }) as never,
    );
    const response = await POST(makeRequest());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ errorCode: "TOTAL_NOT_ZERO" });
    expectNothingWritten();
  });

  it.each([
    ["expired", promotion({ expires_at: 1 }), 0, "PROMO_EXPIRED"],
    ["exhausted", promotion({ max_redemptions: 1 }), 1, "PROMO_MAX_REDEMPTIONS_REACHED"],
  ])("rejects an %s code inside the lock", async (_label, promo, redemptions, errorCode) => {
    stripeMock.promotionCodes.list.mockResolvedValue({ data: [promo] });
    tx.payment.count.mockResolvedValue(redemptions);
    const response = await POST(makeRequest());
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ errorCode });
    expectNothingWritten();
  });

  it("returns success without emailing again for an already-confirmed free trip", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(
      freeTrip({ status: "CONFIRMED", payment: { id: "pay-1", provider: "complimentary", status: "APPROVED" } }) as never,
    );
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ confirmed: true, tripId: "trip-1" });
    expectNothingWritten();
  });

  it("returns success without emailing when a concurrent confirmation of the same trip wins", async () => {
    tx.tripRequest.updateMany.mockResolvedValue({ count: 0 });
    tx.tripRequest.findUnique.mockResolvedValue(
      freeTrip({ status: "CONFIRMED", payment: { id: "pay-1", provider: "complimentary", status: "APPROVED" } }),
    );
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    expect(sendBookingConfirmed).not.toHaveBeenCalled();
    expect(sendAdminNewBooking).not.toHaveBeenCalled();
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a trip that is not awaiting payment", async () => {
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(freeTrip({ status: "CANCELLED" }) as never);
    expect((await POST(makeRequest())).status).toBe(409);
    expectNothingWritten();
  });

  it("rejects a request without a trip id", async () => {
    expect((await POST(makeRequest({}))).status).toBe(400);
    expectNothingWritten();
  });
});
