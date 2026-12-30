import { describe, it, expect, vi, beforeEach } from "vitest";

type RouteModule = typeof import("../route");

// ── Mocks ──────────────────────────────────────────────────────────────────
vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    tripRequest: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    experience: { findUnique: vi.fn(), findFirst: vi.fn() },
    payment: { findUnique: vi.fn() },
    bookingCommissionSnapshot: { findUnique: vi.fn() },
    tripDocument: { findMany: vi.fn() },
    tripTraveler: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/admin/trip-requests", () => ({
  attachAdminTripRequestRelations: vi.fn(() => [
    { id: "trip-1", status: "COMPLETED" },
  ]),
}));

vi.mock("@/lib/trips/revealNotifications", () => ({
  notifyRevealedTrip: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendTripCancelled: vi.fn(),
  sendTripCompleted: vi.fn(),
}));

// ── Imports ────────────────────────────────────────────────────────────────
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { attachAdminTripRequestRelations } from "@/lib/admin/trip-requests";
import { sendTripCompleted } from "@/lib/email";
import { notifyRevealedTrip } from "@/lib/trips/revealNotifications";

const mockAdminUser = (id: string) => ({ id, roles: ["ADMIN"] });
const mockTravelerUser = (id: string) => ({ id, roles: ["TRAVELER"] });
const mockSession = (userId: string) => ({
  user: { id: userId, email: "admin@example.com" },
});

function makePatchRequest(
  id: string,
  body: Record<string, unknown>,
): NextRequest {
  return new NextRequest(`http://localhost/api/admin/trip-requests/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeGetRequest(id: string): NextRequest {
  return new NextRequest(`http://localhost/api/admin/trip-requests/${id}`);
}

describe("GET /api/admin/trip-requests/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(prisma.tripTraveler.findMany).mockResolvedValue([]);
  });

  it("returns 401 with no session", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const mod = (await import("../route")) as RouteModule;
    const res = await mod.GET(makeGetRequest("trip-1"), {
      params: Promise.resolve({ id: "trip-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 403 for a non-admin caller", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("u1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockTravelerUser("u1"),
    );
    const mod = (await import("../route")) as RouteModule;
    const res = await mod.GET(makeGetRequest("trip-1"), {
      params: Promise.resolve({ id: "trip-1" }),
    });
    expect(res.status).toBe(403);
    expect(prisma.tripRequest.findUnique).not.toHaveBeenCalled();
    expect(await res.json()).toEqual({ error: "Forbidden" });
  });


  it.each([
    ["multiple", ["Ciudad de México, México", "São Paulo, Brasil"]],
    ["empty", []],
    ["unavailable", undefined],
  ])("returns %s saved exclusions unchanged before reveal", async (_name, avoidDestinations) => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession("admin-1") as Awaited<ReturnType<typeof getServerSession>>);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockAdminUser("admin-1") as Awaited<ReturnType<typeof prisma.user.findUnique>>)
      .mockResolvedValueOnce({
        id: "user-1",
        name: "Test traveler",
        email: "traveler@example.test",
        locale: "es",
      } as Awaited<ReturnType<typeof prisma.user.findUnique>>);
    (prisma.tripRequest.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "trip-1",
      userId: "user-1",
      experienceId: null,
      status: "CONFIRMED",
      destinationRevealedAt: null,
      avoidDestinations,
    });
    vi.mocked(prisma.payment.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.tripDocument.findMany).mockResolvedValue([]);
    const actual = await vi.importActual<typeof import("@/lib/admin/trip-requests")>("@/lib/admin/trip-requests");
    // This regression specifically exercises the real relation serializer.
    vi.mocked(attachAdminTripRequestRelations).mockImplementationOnce(actual.attachAdminTripRequestRelations);

    const mod = (await import("../route")) as RouteModule;
    const res = await mod.GET(makeGetRequest("trip-1"), {
      params: Promise.resolve({ id: "trip-1" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    const { tripRequest } = await res.json();
    expect(tripRequest.avoidDestinations).toEqual(avoidDestinations);
    expect(tripRequest.destinationRevealedAt).toBeNull();
  });

  it("returns 404 when the trip does not exist", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );
    (
      prisma.tripRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);
    const mod = (await import("../route")) as RouteModule;
    const res = await mod.GET(makeGetRequest("trip-missing"), {
      params: Promise.resolve({ id: "trip-missing" }),
    });
    expect(res.status).toBe(404);
  });

  it("returns tripRequest + experienceItinerary + documents, never status-gated (e.g. CONFIRMED)", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );
    (
      prisma.tripRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue({
      id: "trip-1",
      userId: "user-1",
      experienceId: "exp-1",
      status: "CONFIRMED",
    });
    (
      prisma.experience.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue({
      id: "exp-1",
      title: "Andes Trek",
      itinerary: [{ title: "Day 1", description: "Arrival", image: null }],
      inclusions: ["Breakfast"],
      exclusions: ["Flights"],
    });
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (
      prisma.tripDocument.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue([
      {
        id: "doc-1",
        tripRequestId: "trip-1",
        label: "Hotel",
        country: "AR",
        mimeType: "application/pdf",
        originalFilename: "hotel.pdf",
        sizeBytes: 100,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    const mod = (await import("../route")) as RouteModule;
    const res = await mod.GET(makeGetRequest("trip-1"), {
      params: Promise.resolve({ id: "trip-1" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.experienceItinerary.title).toBe("Andes Trek");
    // The admin reveal preview needs the hero data of the saved experience.
    expect(prisma.experience.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          destinationCity: true,
          destinationCountry: true,
          heroImage: true,
          teaser: true,
        }),
      }),
    );
    expect(body.documents).toHaveLength(1);
    expect(body.documents[0].href).toBe("/api/trips/trip-1/documents/doc-1");
    expect(JSON.stringify(body)).not.toContain("storageKey");
  });

  describe("frozen commission record", () => {
    const asAdmin = () => {
      (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(mockSession("admin-1"));
      (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(mockAdminUser("admin-1"));
      (prisma.tripRequest.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: "trip-1", userId: "user-1", experienceId: null, status: "CONFIRMED",
      });
      (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (prisma.tripDocument.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    };
    const get = async () => {
      const mod = (await import("../route")) as RouteModule;
      return mod.GET(makeGetRequest("trip-1"), { params: Promise.resolve({ id: "trip-1" }) });
    };

    it("returns the frozen Trippers, rates and fee next to the trip, for admins", async () => {
      asAdmin();
      (prisma.bookingCommissionSnapshot.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        frozenAt: new Date("2026-12-15T10:00:00.000Z"),
        landingTripperId: "pedro", landingTripperName: "Pedro", landingTripperSlug: "pedro", landingRate: 0.15,
        linkedTripperId: null, linkedTripperName: null, linkedTripperSlug: null, linkedRate: null,
        referrerTripperId: "rosa", referrerTripperName: "Rosa", referrerTripperSlug: "rosa", referrerRate: 0.05,
        stripeFeeUsd: null, stripeFeeStatus: "PENDING",
        manualSetAt: null, manualSetByName: null, refundsConfirmedAt: null,
      });
      const body = await (await get()).json();
      expect(prisma.bookingCommissionSnapshot.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tripRequestId: "trip-1" } }),
      );
      expect(body.commissionFreeze).toEqual({
        frozenAt: "2026-12-15T10:00:00.000Z",
        landing: { id: "pedro", name: "Pedro", slug: "pedro", rate: 0.15 },
        linked: null,
        referrer: { id: "rosa", name: "Rosa", slug: "rosa", rate: 0.05 },
        stripeFee: { status: "PENDING", amountUsd: null },
        manual: null,
        refundsUnconfirmed: false,
      });
    });

    it("selects the referrer columns of the frozen record", async () => {
      asAdmin();
      (prisma.bookingCommissionSnapshot.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      await get();
      const { select } = (prisma.bookingCommissionSnapshot.findUnique as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(select).toMatchObject({
        referrerTripperId: true, referrerTripperName: true, referrerTripperSlug: true, referrerRate: true,
      });
    });

    it("returns null for a booking paid before the new system", async () => {
      asAdmin();
      (prisma.bookingCommissionSnapshot.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      expect((await (await get()).json()).commissionFreeze).toBeNull();
    });

    it("never reads the record for a non-admin", async () => {
      (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(mockSession("u1"));
      (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(mockTravelerUser("u1"));
      expect((await get()).status).toBe(403);
      expect(prisma.bookingCommissionSnapshot.findUnique).not.toHaveBeenCalled();
    });
  });
});

// ── Tests ──────────────────────────────────────────────────────────────────
describe("PATCH /api/admin/trip-requests/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("clears the derived destination when assignment is explicitly removed", async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession("admin"));
    vi.mocked(prisma.user.findUnique).mockResolvedValue(
      mockAdminUser("admin") as never,
    );
    vi.mocked(prisma.tripRequest.update).mockResolvedValue({
      id: "trip-1",
      userId: "buyer",
      experienceId: null,
    } as never);
    const mod = (await import("../route")) as RouteModule;
    const result = await mod.PATCH(
      makePatchRequest("trip-1", { experienceId: "" }),
      { params: Promise.resolve({ id: "trip-1" }) },
    );
    expect(result.status).toBe(200);
    expect(prisma.tripRequest.update).toHaveBeenCalledWith({
      where: { id: "trip-1" },
      data: { experienceId: null, actualDestination: null },
    });
  });

  it("returns 401 when there is no session", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const mod = (await import("../route")) as RouteModule;
    const res = await mod.PATCH(
      makePatchRequest("trip-1", { status: "COMPLETED" }),
      {
        params: Promise.resolve({ id: "trip-1" }),
      },
    );
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is not admin", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("user-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockTravelerUser("user-1"),
    );
    const mod = (await import("../route")) as RouteModule;
    const res = await mod.PATCH(
      makePatchRequest("trip-1", { status: "COMPLETED" }),
      {
        params: Promise.resolve({ id: "trip-1" }),
      },
    );
    expect(res.status).toBe(403);
  });

  it("generates and persists reviewToken before calling sendTripCompleted on COMPLETED transition", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );

    const updatedTrip = {
      id: "trip-1",
      status: "COMPLETED",
      userId: "user-1",
      completedAt: new Date(),
      experienceId: null,
      reviewToken: null,
    };

    (prisma.tripRequest.update as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(updatedTrip) // first update (status)
      .mockResolvedValueOnce({ ...updatedTrip, reviewToken: "test-token" }); // second update (reviewToken)

    (
      prisma.experience.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );

    const mod = (await import("../route")) as RouteModule;
    await mod.PATCH(makePatchRequest("trip-1", { status: "COMPLETED" }), {
      params: Promise.resolve({ id: "trip-1" }),
    });

    // Second tripRequest.update call must be for reviewToken persistence
    const calls = (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mock
      .calls;
    const reviewTokenCall = calls.find(
      (call: unknown[]) =>
        (call[0] as { data?: { reviewToken?: unknown } }).data?.reviewToken !==
        undefined,
    );
    expect(reviewTokenCall).toBeTruthy();

    // sendTripCompleted must be called after token persistence
    expect(sendTripCompleted).toHaveBeenCalled();
  });

  it("does not overwrite existing reviewToken on re-transition to COMPLETED", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );

    const tripWithExistingToken = {
      id: "trip-1",
      status: "COMPLETED",
      userId: "user-1",
      completedAt: new Date(),
      experienceId: null,
      reviewToken: "existing-token-abc",
    };

    (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mockResolvedValue(
      tripWithExistingToken,
    );
    (
      prisma.experience.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );

    const mod = (await import("../route")) as RouteModule;
    await mod.PATCH(makePatchRequest("trip-1", { status: "COMPLETED" }), {
      params: Promise.resolve({ id: "trip-1" }),
    });

    // reviewToken update should not be called with a new token when one already exists
    const calls = (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mock
      .calls;
    const tokenUpdateCalls = calls.filter(
      (call: unknown[]) =>
        (call[0] as { data?: { reviewToken?: unknown } }).data?.reviewToken !==
        undefined,
    );
    // If existing token, no separate token update call should happen
    // The guard is: token update only happens when reviewToken is null on the returned trip
    expect(tokenUpdateCalls.length).toBe(0);
  });

  it("does not call sendTripCompleted for non-COMPLETED transitions", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );

    (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "trip-1",
      status: "REVEALED",
      userId: "user-1",
      destinationRevealedAt: new Date(),
      experienceId: null,
      reviewToken: null,
    });
    (
      prisma.experience.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );

    const mod = (await import("../route")) as RouteModule;
    await mod.PATCH(makePatchRequest("trip-1", { status: "REVEALED" }), {
      params: Promise.resolve({ id: "trip-1" }),
    });

    expect(sendTripCompleted).not.toHaveBeenCalled();
  });

  it.each([
    ["delivers", () => vi.mocked(notifyRevealedTrip).mockResolvedValue({ notified: 2, failed: 0 })],
    ["fails", () => vi.mocked(notifyRevealedTrip).mockRejectedValue(new Error("db down"))],
  ])("awaits the per-recipient reveal notification on a manual REVEALED transition and never fails the PATCH when it %s", async (_name, arrange) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(mockSession("admin-1"));
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(mockAdminUser("admin-1"));
    (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "trip-1", status: "REVEALED", userId: "user-1", destinationRevealedAt: new Date(), experienceId: null, reviewToken: null,
    });
    (prisma.experience.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    arrange();

    const mod = (await import("../route")) as RouteModule;
    const res = await mod.PATCH(makePatchRequest("trip-1", { status: "REVEALED" }), {
      params: Promise.resolve({ id: "trip-1" }),
    });

    expect(res.status).toBe(200);
    expect(notifyRevealedTrip).toHaveBeenCalledWith("trip-1", expect.any(Date));
  });

  it("returns 400 (not 422) and performs no tripRequest.update when the assigned experience's owner is inactive", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );
    // No matching row because the owner-active join excludes it.
    (prisma.experience.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );

    const mod = (await import("../route")) as RouteModule;
    const res = await mod.PATCH(
      makePatchRequest("trip-1", { experienceId: "exp-inactive-owner" }),
      { params: Promise.resolve({ id: "trip-1" }) },
    );

    expect(res.status).toBe(400);
    expect(prisma.tripRequest.update).not.toHaveBeenCalled();
  });

  it("checks owner-active BEFORE writing, and derives actualDestination from the pre-checked experience without a second lookup", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminUser("admin-1"),
    );
    (prisma.experience.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(
      {
        destinationCity: "Bariloche",
        destinationCountry: "Argentina",
      },
    );
    (prisma.tripRequest.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "trip-1",
      status: "CONFIRMED",
      userId: "user-1",
      experienceId: "exp-active-owner",
      reviewToken: null,
    });
    (prisma.payment.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (
      prisma.experience.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue(null);

    const mod = (await import("../route")) as RouteModule;
    const res = await mod.PATCH(
      makePatchRequest("trip-1", { experienceId: "exp-active-owner" }),
      { params: Promise.resolve({ id: "trip-1" }) },
    );

    expect(res.status).toBe(200);
    expect(prisma.experience.findFirst).toHaveBeenCalledTimes(1);
    const findFirstArgs = (
      prisma.experience.findFirst as ReturnType<typeof vi.fn>
    ).mock.calls[0][0];
    expect(findFirstArgs.where).toMatchObject({
      id: "exp-active-owner",
      owner: { isActive: true },
    });
    // The single tripRequest.update call must already carry the derived
    // actualDestination — no separate update-then-lookup-then-update dance.
    expect(prisma.tripRequest.update).toHaveBeenCalledTimes(1);
    const updateArgs = (prisma.tripRequest.update as ReturnType<typeof vi.fn>)
      .mock.calls[0][0];
    expect(updateArgs.data.actualDestination).toBe("Bariloche, Argentina");
  });
});
