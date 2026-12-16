import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock("@/lib/tripper/tripper-commissions.server", () => ({
  loadTripperCommissions: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { loadTripperCommissions } from "@/lib/tripper/tripper-commissions.server";
import { GET } from "../route";

const session = getServerSession as unknown as ReturnType<typeof vi.fn>;
const findUser = prisma.user.findUnique as unknown as ReturnType<typeof vi.fn>;
const load = loadTripperCommissions as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => vi.clearAllMocks());

describe("GET /api/tripper/earnings", () => {
  it("401 without a session", async () => {
    session.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(load).not.toHaveBeenCalled();
  });

  it("403 for a signed-in traveler", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    findUser.mockResolvedValue({ id: "u1", roles: ["TRAVELER"] });
    expect((await GET()).status).toBe(403);
    expect(load).not.toHaveBeenCalled();
  });

  it("returns only the caller's own commissions", async () => {
    const commissions = {
      entries: [],
      counts: { pendingCalculation: 0, priorSystem: 0 },
      totals: { calculatedUsd: 0, payableUsd: 0 },
    };
    session.mockResolvedValue({ user: { id: "t1" } });
    findUser.mockResolvedValue({ id: "t1", roles: ["TRIPPER"] });
    load.mockResolvedValue(commissions);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ commissions });
    expect(load).toHaveBeenCalledWith("t1");
  });

  it("500 with a generic error when loading fails", async () => {
    session.mockResolvedValue({ user: { id: "t1" } });
    findUser.mockResolvedValue({ id: "t1", roles: ["TRIPPER"] });
    load.mockRejectedValue(new Error("db down"));
    const res = await GET();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("db down");
  });
});
