import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
const service = vi.hoisted(() => ({ loadAdminTripperPayouts: vi.fn(), recordCommissionPayout: vi.fn() }));
vi.mock("@/lib/tripper/commission-payouts.server", () => service);

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { GET, POST } from "../route";

const ctx = { params: Promise.resolve({ tripperId: "juana" }) };
const body = {
  items: [{ tripRequestId: "t1", role: "LANDING" }],
  expectedTotalCents: 10500,
  method: "MERCURY",
  reference: "wire-1",
  payoutDate: "2026-12-15",
};
const post = (b: unknown) =>
  new NextRequest("http://localhost/api/admin/commission-payouts/juana", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof b === "string" ? b : JSON.stringify(b),
  });
const get = () => new NextRequest("http://localhost/api/admin/commission-payouts/juana");
const signIn = (roles: string[] | null) => {
  vi.mocked(getServerSession).mockResolvedValue(roles ? ({ user: { id: "u1" } } as never) : null);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(roles ? ({ id: "u1", roles } as never) : null);
};

beforeEach(() => vi.resetAllMocks());

describe.each([
  ["GET", () => GET(get(), ctx)],
  ["POST", () => POST(post(body), ctx)],
])("%s is admin only", (_name, call) => {
  it("401 without a session", async () => {
    signIn(null);
    expect((await call()).status).toBe(401);
  });
  it.each([["TRAVELER"], ["TRIPPER"]])("403 for a %s, and the service is never reached", async (role) => {
    signIn([role]);
    expect((await call()).status).toBe(403);
    expect(service.loadAdminTripperPayouts).not.toHaveBeenCalled();
    expect(service.recordCommissionPayout).not.toHaveBeenCalled();
  });
});

describe("GET", () => {
  it("returns the Tripper's payable lines and past payouts, uncached", async () => {
    signIn(["ADMIN"]);
    service.loadAdminTripperPayouts.mockResolvedValue({ tripper: { id: "juana" } });
    const res = await GET(get(), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(service.loadAdminTripperPayouts).toHaveBeenCalledWith("juana");
  });
  it("404 for a Tripper that does not exist", async () => {
    signIn(["ADMIN"]);
    service.loadAdminTripperPayouts.mockResolvedValue(null);
    expect((await GET(get(), ctx)).status).toBe(404);
  });
});

describe("POST", () => {
  it("records the payout as the signed-in admin and answers 201", async () => {
    signIn(["ADMIN"]);
    service.recordCommissionPayout.mockResolvedValue({ ok: true, payout: { id: "p1" } });
    const res = await POST(post(body), ctx);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ payout: { id: "p1" } });
    const [tripperId, request, who] = service.recordCommissionPayout.mock.calls[0];
    expect(tripperId).toBe("juana");
    expect(who).toEqual({ id: "u1" });
    expect(request).toMatchObject({ method: "MERCURY", reference: "wire-1", expectedTotalCents: 10500 });
  });

  it.each([
    ["no reference", { ...body, reference: "" }],
    ["an unknown method", { ...body, method: "CASH" }],
    ["a bad date", { ...body, payoutDate: "yesterday" }],
    ["not JSON", "{nope"],
  ])("400 for %s, and nothing is recorded", async (_n, b) => {
    signIn(["ADMIN"]);
    const res = await POST(post(b), ctx);
    expect(res.status).toBe(400);
    expect(service.recordCommissionPayout).not.toHaveBeenCalled();
  });

  it.each([
    [409, "changed"],
    [422, "not_positive"],
    [404, "tripper_not_found"],
  ])("passes a refusal through: %s %s", async (status, error) => {
    signIn(["ADMIN"]);
    service.recordCommissionPayout.mockResolvedValue({ ok: false, status, error });
    const res = await POST(post(body), ctx);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });
});
