import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ──────────────────────────────────────────────────────────────────
vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/db/payment", () => ({
  findPaymentByStripeIntentId: vi.fn(),
}));

const shareMocks = vi.hoisted(() => ({ findShare: vi.fn() }));
vi.mock("@/lib/db/paymentShare", () => ({ findShareByIntent: shareMocks.findShare }));
vi.mock("@/lib/stripe", () => ({
  getStripe: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    tripRequest: {
      findUnique: vi.fn(),
    },
    tripTraveler: {
      createMany: vi.fn(),
    },
    paymentShare: {
      findFirst: vi.fn(),
    },
    payment: {
      findUnique: vi.fn(),
    },
  },
}));

import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { findPaymentByStripeIntentId } from "@/lib/db/payment";
import { prisma } from "@/lib/prisma";

type RouteModule = typeof import("../route");

// ── Fixtures ───────────────────────────────────────────────────────────────
const DAY_MS = 24 * 60 * 60 * 1000;

function makeTripRow() {
  return {
    id: "trip-1",
    status: "CONFIRMED",
    userId: "buyer-1",
    startDate: new Date(Date.now() + 30 * DAY_MS),
    endDate: new Date(Date.now() + 34 * DAY_MS),
    travelersLockedAt: null,
    level: "essenza",
    nights: 4,
    originCity: "Buenos Aires",
    originCountry: "Argentina",
    pax: 3,
    paxDetails: { adults: 2, minors: 1 },
    type: "family",
    payment: { status: "APPROVED" },
    travelers: [
      {
        id: "trav-1",
        kind: "ADULT",
        status: "PENDING",
        fullName: null,
        email: null,
        idDocument: null,
        dateOfBirth: null,
        invitedAt: null,
        submittedAt: null,
        createdAt: new Date(),
      },
      {
        id: "trav-2",
        kind: "MINOR",
        status: "PENDING",
        fullName: null,
        email: null,
        idDocument: null,
        dateOfBirth: null,
        invitedAt: null,
        submittedAt: null,
        createdAt: new Date(),
      },
    ],
  };
}

function makeRequest() {
  return new NextRequest(
    "http://localhost/api/stripe/trip-summary?paymentIntentId=pi_123",
    { method: "GET" },
  );
}

describe("GET /api/stripe/trip-summary", () => {
  let GET: RouteModule["GET"];

  beforeEach(async () => {
    vi.resetAllMocks();
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: { id: "buyer-1" },
    });
    (
      prisma.tripRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(makeTripRow());

    const mod = await import("../route");
    GET = mod.GET;
  });

  it("includes paxDetails and roster in the trip payload", async () => {
    (findPaymentByStripeIntentId as ReturnType<typeof vi.fn>).mockResolvedValue(
      {
        amount: 1000,
        status: "APPROVED",
        currency: "usd",
        userId: "buyer-1",
        stripePaymentIntentId: null,
        tripRequest: makeTripRow(),
      },
    );

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.payment.status).toBe("APPROVED");
    expect(body.trip.status).toBe("CONFIRMED");
    expect(body.trip.paxDetails).toEqual({ adults: 2, minors: 1 });
    expect(body.trip.roster).toBeDefined();
    expect(body.trip.roster.cap).toBe(2);
    expect(body.trip.roster.travelers).toHaveLength(2);
  });

  it("reports the amount actually charged: the trip bill when paying the total", async () => {
    vi.mocked(findPaymentByStripeIntentId).mockResolvedValue({
      id: "payment-1", amount: 3070, status: "APPROVED", currency: "USD", userId: "buyer-1",
      stripePaymentIntentId: null, tripRequest: { ...makeTripRow(), paymentMode: "TOTAL" },
    } as never);
    const body = await (await GET(makeRequest())).json();
    expect(body.payment.amount).toBe(3070);
    expect(prisma.paymentShare.findFirst).not.toHaveBeenCalled();
  });

  it("reports the organizer's own share when the trip is paid individually", async () => {
    vi.mocked(findPaymentByStripeIntentId).mockResolvedValue({
      id: "payment-1", amount: 3070, status: "APPROVED", currency: "USD", userId: "buyer-1",
      stripePaymentIntentId: null,
      tripRequest: { ...makeTripRow(), status: "COLLECTING", paymentMode: "INDIVIDUAL" },
    } as never);
    vi.mocked(prisma.paymentShare.findFirst).mockResolvedValue({ amount: 1023.34 } as never);
    const body = await (await GET(makeRequest())).json();
    expect(prisma.paymentShare.findFirst).toHaveBeenCalledWith({
      where: { paymentId: "payment-1", travelerId: null, userId: "buyer-1", kind: "SHARE" },
      select: { amount: true },
    });
    expect(body.payment.amount).toBe(1023.34);
    expect(body.trip.status).toBe("COLLECTING");
  });

  it("summarizes a companion's own share payment: their amount, no roster", async () => {
    vi.mocked(findPaymentByStripeIntentId).mockResolvedValue(null as never);
    shareMocks.findShare.mockResolvedValue({
      id: "share-1",
      userId: "buyer-1",
      amount: 250,
      currency: "USD",
      status: "APPROVED",
      stripePaymentIntentId: "pi_share",
      payment: { tripRequest: { ...makeTripRow(), status: "COLLECTING", paymentMode: "INDIVIDUAL" } },
    });
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.payment).toMatchObject({ amount: 250, currency: "USD", status: "APPROVED" });
    expect(body.trip).toMatchObject({ id: "trip-1", status: "COLLECTING", type: "family" });
    expect(body.trip.roster).toBeNull();
  });

  it("refuses another person's share payment", async () => {
    vi.mocked(findPaymentByStripeIntentId).mockResolvedValue(null as never);
    shareMocks.findShare.mockResolvedValue({ id: "share-1", userId: "someone-else", payment: { tripRequest: makeTripRow() } });
    expect((await GET(makeRequest())).status).toBe(403);
  });
});


describe("GET /api/stripe/trip-summary?tripId (free booking)", () => {
  let GET: RouteModule["GET"];
  const request = () =>
    new NextRequest("http://localhost/api/stripe/trip-summary?tripId=trip-1", { method: "GET" });
  const freePayment = (overrides: Record<string, unknown> = {}) => ({
    id: "payment-1", amount: 0, status: "APPROVED", currency: "USD", userId: "buyer-1",
    provider: "complimentary", stripePaymentIntentId: null,
    tripRequest: { ...makeTripRow(), paymentMode: "TOTAL" },
    ...overrides,
  });

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "buyer-1" } } as never);
    vi.mocked(prisma.tripRequest.findUnique).mockResolvedValue(makeTripRow() as never);
    GET = (await import("../route")).GET;
  });

  it("summarizes a complimentary booking at USD 0 without a receipt", async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValue(freePayment() as never);
    const res = await GET(request());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.payment).toEqual({ amount: 0, currency: "USD", status: "APPROVED", receiptUrl: null });
    expect(body.trip.status).toBe("CONFIRMED");
  });

  it("refuses another buyer's free booking", async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValue(freePayment({ userId: "someone-else" }) as never);
    expect((await GET(request())).status).toBe(403);
  });

  it("does not resolve a paid booking by trip id", async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValue(freePayment({ provider: "stripe" }) as never);
    expect((await GET(request())).status).toBe(404);
  });
});
