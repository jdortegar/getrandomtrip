import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
const service = vi.hoisted(() => ({ loadManualLandingState: vi.fn(), setManualLandingTripper: vi.fn() }));
vi.mock("@/lib/tripper/manual-landing.server", () => service);

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { GET, PUT } from "../route";

const ctx = { params: Promise.resolve({ id: "trip-1" }) };
const put = (body: unknown) =>
  new NextRequest("http://localhost/api/admin/trip-requests/trip-1/landing-tripper", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = () => new NextRequest("http://localhost/api/admin/trip-requests/trip-1/landing-tripper");
const signIn = (roles: string[] | null) => {
  vi.mocked(getServerSession).mockResolvedValue(roles ? ({ user: { id: "u1" } } as never) : null);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(roles ? ({ id: "u1", roles } as never) : null);
};

beforeEach(() => vi.resetAllMocks());

describe.each([
  ["GET", () => GET(get(), ctx)],
  ["PUT", () => PUT(put({ tripperId: "juana" }), ctx)],
])("%s is admin only", (_name, call) => {
  it("401 without a session", async () => {
    signIn(null);
    expect((await call()).status).toBe(401);
  });
  it.each([["TRAVELER"], ["TRIPPER"]])("403 for a %s, and the service is never reached", async (role) => {
    signIn([role]);
    expect((await call()).status).toBe(403);
    expect(service.loadManualLandingState).not.toHaveBeenCalled();
    expect(service.setManualLandingTripper).not.toHaveBeenCalled();
  });
});

describe("GET", () => {
  it("returns what the admin may do, uncached", async () => {
    signIn(["ADMIN"]);
    service.loadManualLandingState.mockResolvedValue({ state: "can_set", trippers: [] });
    const res = await GET(get(), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ state: "can_set", trippers: [] });
  });

  it("404 for a missing trip", async () => {
    signIn(["ADMIN"]);
    service.loadManualLandingState.mockResolvedValue(null);
    expect((await GET(get(), ctx)).status).toBe(404);
  });
});

describe("PUT", () => {
  it.each([[{}], [{ tripperId: 5 }], [{ tripperId: "" }], ["{nope"]])("400 for a malformed body %j, writing nothing", async (body) => {
    signIn(["ADMIN"]);
    expect((await PUT(put(body), ctx)).status).toBe(400);
    expect(service.setManualLandingTripper).not.toHaveBeenCalled();
  });

  it("sets the Landing Tripper as the calling admin", async () => {
    signIn(["ADMIN"]);
    service.setManualLandingTripper.mockResolvedValue({ ok: true, refundsConfirmed: false });
    const res = await PUT(put({ tripperId: "juana" }), ctx);
    expect(service.setManualLandingTripper).toHaveBeenCalledWith("trip-1", "juana", { id: "u1" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ refundsConfirmed: false });
  });

  it("null removes the Landing Tripper", async () => {
    signIn(["ADMIN"]);
    service.setManualLandingTripper.mockResolvedValue({ ok: true, refundsConfirmed: true });
    await PUT(put({ tripperId: null }), ctx);
    expect(service.setManualLandingTripper).toHaveBeenCalledWith("trip-1", null, { id: "u1" });
  });

  it("passes a refusal through with its status and code", async () => {
    signIn(["ADMIN"]);
    service.setManualLandingTripper.mockResolvedValue({ ok: false, status: 409, error: "frozen_at_payment" });
    const res = await PUT(put({ tripperId: "juana" }), ctx);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "frozen_at_payment" });
  });
});
