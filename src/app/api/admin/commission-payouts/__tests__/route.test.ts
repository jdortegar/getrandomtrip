import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
const service = vi.hoisted(() => ({ loadPayoutsOverview: vi.fn() }));
vi.mock("@/lib/tripper/commission-payouts.server", () => service);

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { GET } from "../route";

const signIn = (roles: string[] | null) => {
  vi.mocked(getServerSession).mockResolvedValue(roles ? ({ user: { id: "u1" } } as never) : null);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(roles ? ({ id: "u1", roles } as never) : null);
};

beforeEach(() => vi.resetAllMocks());

describe("GET /api/admin/commission-payouts", () => {
  it("401 without a session", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });

  it.each([["TRAVELER"], ["TRIPPER"]])("403 for a %s, and nothing is loaded", async (role) => {
    signIn([role]);
    expect((await GET()).status).toBe(403);
    expect(service.loadPayoutsOverview).not.toHaveBeenCalled();
  });

  it("returns the overview to an admin, uncached", async () => {
    signIn(["ADMIN"]);
    service.loadPayoutsOverview.mockResolvedValue({ trippers: [], noAccount: { count: 0, totalCents: 0 } });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ trippers: [], noAccount: { count: 0, totalCents: 0 } });
  });
});
