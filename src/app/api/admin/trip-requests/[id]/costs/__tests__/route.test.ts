import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
const service = vi.hoisted(() => ({ loadAdminBookingCommission: vi.fn(), saveBookingCosts: vi.fn() }));
vi.mock("@/lib/tripper/booking-commission.server", () => service);

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { GET, PATCH } from "../route";

const ctx = { params: Promise.resolve({ id: "trip-1" }) };
const patch = (body: unknown) =>
  new NextRequest("http://localhost/api/admin/trip-requests/trip-1/costs", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = () => new NextRequest("http://localhost/api/admin/trip-requests/trip-1/costs");
const signIn = (roles: string[] | null) => {
  vi.mocked(getServerSession).mockResolvedValue(roles ? ({ user: { id: "u1" } } as never) : null);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(roles ? ({ id: "u1", roles } as never) : null);
};

beforeEach(() => vi.resetAllMocks());

describe.each([
  ["GET", () => GET(get(), ctx)],
  ["PATCH", () => PATCH(patch({ hotelUsd: 1 }), ctx)],
])("%s is admin only", (_name, call) => {
  it("401 without a session", async () => {
    signIn(null);
    expect((await call()).status).toBe(401);
  });
  it.each([["TRAVELER"], ["TRIPPER"]])("403 for a %s, and the service is never reached", async (role) => {
    signIn([role]);
    expect((await call()).status).toBe(403);
    expect(service.loadAdminBookingCommission).not.toHaveBeenCalled();
    expect(service.saveBookingCosts).not.toHaveBeenCalled();
  });
});

describe("GET", () => {
  it("returns the commission, uncached", async () => {
    signIn(["ADMIN"]);
    service.loadAdminBookingCommission.mockResolvedValue({ state: "PENDING_CALCULATION" });
    const res = await GET(get(), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ commission: { state: "PENDING_CALCULATION" } });
  });

  it("returns commission null for a booking paid before the system", async () => {
    signIn(["ADMIN"]);
    service.loadAdminBookingCommission.mockResolvedValue(null);
    expect(await (await GET(get(), ctx)).json()).toEqual({ commission: null });
  });
});

describe("PATCH", () => {
  it("rejects invalid amounts with 400 and per-field errors, writing nothing", async () => {
    signIn(["ADMIN"]);
    const res = await PATCH(patch({ hotelUsd: -5, extrasUsd: "abc" }), ctx);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_request", fields: { hotelUsd: "invalid_amount", extrasUsd: "invalid_amount" } });
    expect(service.saveBookingCosts).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON with 400", async () => {
    signIn(["ADMIN"]);
    expect((await PATCH(patch("{nope"), ctx)).status).toBe(400);
  });

  it("saves and returns the new commission", async () => {
    signIn(["ADMIN"]);
    service.saveBookingCosts.mockResolvedValue({ ok: true, commission: { state: "CALCULATED" } });
    const res = await PATCH(patch({ hotelUsd: 10 }), ctx);
    expect(res.status).toBe(200);
    expect(service.saveBookingCosts).toHaveBeenCalledWith("trip-1", { ok: true, action: "save", patch: { hotelUsd: 10 } }, { id: "u1" });
    expect(await res.json()).toEqual({ commission: { state: "CALCULATED" } });
  });

  it.each([
    [{ ok: false, status: 404, error: "no_commission_record" }, 404, { error: "no_commission_record" }],
    [{ ok: false, status: 409, error: "costs_final" }, 409, { error: "costs_final" }],
    [{ ok: false, status: 422, error: "missing_costs", fields: ["hotelUsd"] }, 422, { error: "missing_costs", fields: ["hotelUsd"] }],
  ])("maps a service refusal %#", async (result, status, body) => {
    signIn(["ADMIN"]);
    service.saveBookingCosts.mockResolvedValue(result);
    const res = await PATCH(patch({ action: "finalize" }), ctx);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual(body);
  });
});
