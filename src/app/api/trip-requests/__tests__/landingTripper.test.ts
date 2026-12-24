import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findFirst: vi.fn() },
  experience: { findMany: vi.fn() },
  tripRequest: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
}));
const stripe = vi.hoisted(() => ({
  paymentIntents: { retrieve: vi.fn(), cancel: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => stripe }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-auth", () => ({
  getServerSession: async () => ({ user: { email: "buyer@test.com" } }),
}));
import { POST } from "../route";

/**
 * The journey's Pagar sends `tripper` as the CURRENT landing: a slug, or
 * explicit `null` for "no landing now". Every other caller of this endpoint
 * (checkout, dashboard edits, XSED) omits the key and must never touch the
 * stored Landing Tripper.
 */
const draft = {
  id: "draft",
  userId: "buyer",
  type: "group",
  level: "essenza",
  excuseKey: "group-naturaleza-fauna",
  pax: 2,
  nights: 3,
  paxDetails: { adults: 2, minors: 0, rooms: 1 },
  status: "SAVED",
  startDate: new Date("2099-01-01"),
  endDate: new Date("2099-01-04"),
  updatedAt: new Date(1),
  from: "journey",
  originCountry: "Argentina",
  originCity: "Buenos Aires",
  tripperId: "tripper-old",
  usesBasePrice: false,
  transport: "plane",
  accommodationType: "any",
  climate: "any",
  maxTravelTime: "no-limit",
  departPref: "any",
  arrivePref: "any",
  avoidDestinations: [],
  addons: [],
  payment: null as null | { status: string; stripePaymentIntentId: string },
};
const journeyBody = {
  type: "group",
  level: "essenza",
  excuseKey: "group-naturaleza-fauna",
  originCountry: "Argentina",
  originCity: "Buenos Aires",
  pax: 2,
  nights: 3,
  startDate: "2099-01-01",
  endDate: "2099-01-04",
  transport: "plane",
  transportPreferences: ["plane"],
  status: "SAVED",
};
const request = (body: object) =>
  new Request("http://localhost/api/trip-requests", {
    method: "POST",
    body: JSON.stringify(body),
  }) as import("next/server").NextRequest;
const lastUpdateData = () =>
  db.tripRequest.update.mock.calls.at(-1)?.[0].data as Record<string, unknown>;

describe("POST /api/trip-requests — Landing Tripper on Pagar", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.user.findUnique.mockResolvedValue({ id: "buyer" });
    db.user.findFirst.mockResolvedValue({ id: "tripper-new" });
    db.experience.findMany.mockResolvedValue([{ type: ["group"], level: "essenza" }]);
    db.tripRequest.findFirst.mockResolvedValue(draft);
    db.tripRequest.update.mockImplementation(async ({ data }) => ({
      ...draft,
      ...data,
    }));
    db.tripRequest.create.mockImplementation(async ({ data }) => ({
      id: "new",
      ...data,
    }));
    stripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_old",
      status: "requires_payment_method",
    });
    stripe.paymentIntents.cancel.mockResolvedValue({ id: "pi_old" });
  });

  describe.each([
    ["reused family draft", {}],
    ["explicit draft id", { id: "draft" }],
  ])("%s", (_name, idPart) => {
    const body = (extra: object) => ({ ...journeyBody, ...idPart, ...extra });

    it("replaces the draft's Tripper with the current landing", async () => {
      const res = await POST(request(body({ tripper: "carla" })));

      expect(res.status).toBe(200);
      expect(lastUpdateData().tripperId).toBe("tripper-new");
    });

    it("clears the draft's Tripper when the journey has no landing now (tripper: null)", async () => {
      const res = await POST(request(body({ tripper: null })));

      expect(res.status).toBe(200);
      expect(lastUpdateData().tripperId).toBeNull();
      expect(db.user.findFirst).not.toHaveBeenCalled();
    });

    it("clears the draft's Tripper when the landing no longer resolves to a live Tripper", async () => {
      db.user.findFirst.mockResolvedValue(null);

      await POST(request(body({ tripper: "gone" })));

      expect(lastUpdateData().tripperId).toBeNull();
    });

    it("keeps the Tripper but sells at base price without an active experience", async () => {
      db.experience.findMany.mockResolvedValue([]);

      await POST(request(body({ tripper: "carla" })));

      expect(lastUpdateData()).toMatchObject({ tripperId: "tripper-new", usesBasePrice: true });
      expect(db.experience.findMany).toHaveBeenCalledWith({
        select: { level: true, type: true },
        where: { isActive: true, ownerId: "tripper-new", status: "ACTIVE" },
      });
    });

    it("uses the Tripper's prices with an active experience of that type and level", async () => {
      await POST(request(body({ tripper: "carla" })));

      expect(lastUpdateData().usesBasePrice).toBe(false);
    });

    it("cancels the old payment intent when the same Tripper's trip moves to base price", async () => {
      db.experience.findMany.mockResolvedValue([]);
      db.user.findFirst.mockResolvedValue({ id: "tripper-old" });
      db.tripRequest.findFirst.mockResolvedValue({
        ...draft,
        payment: { status: "PENDING", stripePaymentIntentId: "pi_old" },
      });

      await POST(request(body({ tripper: "old" })));

      expect(stripe.paymentIntents.cancel).toHaveBeenCalledWith("pi_old");
    });

    it("cancels the old payment intent when the Tripper change can change the price", async () => {
      db.tripRequest.findFirst.mockResolvedValue({
        ...draft,
        payment: { status: "PENDING", stripePaymentIntentId: "pi_old" },
      });

      const res = await POST(request(body({ tripper: "carla" })));

      expect(res.status).toBe(200);
      expect(stripe.paymentIntents.cancel).toHaveBeenCalledWith("pi_old");
      expect(db.tripRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ updatedAt: draft.updatedAt }),
        }),
      );
    });

    it("keeps the payment intent when the landing is the same Tripper the draft already has", async () => {
      db.tripRequest.findFirst.mockResolvedValue({
        ...draft,
        payment: { status: "PENDING", stripePaymentIntentId: "pi_old" },
      });
      db.user.findFirst.mockResolvedValue({ id: "tripper-old" });

      await POST(request(body({ tripper: "old" })));

      expect(stripe.paymentIntents.cancel).not.toHaveBeenCalled();
    });
  });

  it("leaves the stored Tripper alone when the caller sends no tripper key (reused draft: XSED or journey without the field)", async () => {
    await POST(request(journeyBody));

    expect(lastUpdateData().tripperId).toBe("tripper-old");
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ["checkout party edit", { id: "draft", pax: 3, paxDetails: { adults: 3, minors: 0, rooms: 1 } }],
    ["dashboard metadata edit", { id: "draft", originCity: "Rosario" }],
    ["dashboard status edit", { id: "draft", status: "SAVED" }],
  ])("never writes the Tripper on an explicit-id update without the key: %s", async (_name, body) => {
    await POST(request(body));

    expect(db.tripRequest.update).toHaveBeenCalled();
    expect(lastUpdateData()).not.toHaveProperty("tripperId");
    expect(lastUpdateData()).not.toHaveProperty("usesBasePrice");
    expect(stripe.paymentIntents.cancel).not.toHaveBeenCalled();
  });

  it("decides the price again when an edit changes the level", async () => {
    await POST(request({ id: "draft", level: "bivouac" }));

    expect(lastUpdateData().usesBasePrice).toBe(true);
  });

  it("a brand-new draft without an active experience keeps the Tripper at base price", async () => {
    db.experience.findMany.mockResolvedValue([]);
    db.tripRequest.findFirst.mockResolvedValue(null);

    await POST(request({ ...journeyBody, tripper: "carla" }));

    expect(db.tripRequest.create.mock.calls.at(-1)?.[0].data).toMatchObject({
      tripperId: "tripper-new",
      usesBasePrice: true,
    });
  });

  it("a brand-new draft takes the current landing, or none", async () => {
    db.tripRequest.findFirst.mockResolvedValue(null);

    await POST(request({ ...journeyBody, tripper: "carla" }));
    expect(db.tripRequest.create.mock.calls.at(-1)?.[0].data.tripperId).toBe(
      "tripper-new",
    );

    await POST(request({ ...journeyBody, tripper: null }));
    expect(
      db.tripRequest.create.mock.calls.at(-1)?.[0].data.tripperId,
    ).toBeNull();
  });
});
