import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
const service = vi.hoisted(() => ({ retryManualRefundSync: vi.fn() }));
vi.mock("@/lib/tripper/manual-landing.server", () => service);

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { POST } from "../route";

const ctx = { params: Promise.resolve({ id: "trip-1" }) };
const post = () => new NextRequest("http://localhost/api/admin/trip-requests/trip-1/landing-tripper/refunds", { method: "POST" });
const signIn = (roles: string[] | null) => {
  vi.mocked(getServerSession).mockResolvedValue(roles ? ({ user: { id: "u1" } } as never) : null);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(roles ? ({ id: "u1", roles } as never) : null);
};

beforeEach(() => vi.resetAllMocks());

describe("POST refunds retry", () => {
  it("401 without a session, 403 for a Tripper, and the service is never reached", async () => {
    signIn(null);
    expect((await POST(post(), ctx)).status).toBe(401);
    signIn(["TRIPPER"]);
    expect((await POST(post(), ctx)).status).toBe(403);
    expect(service.retryManualRefundSync).not.toHaveBeenCalled();
  });

  it("retries the sync and reports whether the total is now confirmed", async () => {
    signIn(["ADMIN"]);
    service.retryManualRefundSync.mockResolvedValue({ ok: true, refundsConfirmed: false });
    const res = await POST(post(), ctx);
    expect(service.retryManualRefundSync).toHaveBeenCalledWith("trip-1");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ refundsConfirmed: false });
  });

  it("passes a refusal through", async () => {
    signIn(["ADMIN"]);
    service.retryManualRefundSync.mockResolvedValue({ ok: false, status: 409, error: "frozen_at_payment" });
    const res = await POST(post(), ctx);
    expect(res.status).toBe(409);
  });
});
