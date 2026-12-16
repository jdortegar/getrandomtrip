import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  generateUniqueTripperSlug: vi.fn().mockResolvedValue("some-slug"),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { PATCH as selfPatch } from "@/app/api/user/tripper/route";
import { PATCH as adminPatch } from "@/app/api/admin/users/[id]/route";

const user = prisma.user as unknown as Record<string, ReturnType<typeof vi.fn>>;

const request = (url: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  vi.resetAllMocks();
  (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue({
    user: { id: "tripper-1", email: "tripper@example.com" },
  });
  user.findUnique.mockResolvedValue({ name: "Some Tripper", roles: ["TRAVELER", "TRIPPER"] });
  user.update.mockResolvedValue({ id: "tripper-1", roles: ["TRAVELER", "TRIPPER"] });
});

describe("a Tripper cannot set their own referral commission", () => {
  it("PATCH /api/user/tripper never writes or returns it", async () => {
    const res = await selfPatch(
      request("/api/user/tripper", { referralCommission: 100, availableTypes: ["classic"] }),
    );
    expect(res.status).toBe(200);
    const args = user.update.mock.calls[0][0];
    expect("referralCommission" in args.data).toBe(false);
    expect(args.select?.referralCommission).toBeUndefined();
  });

  it("PATCH /api/admin/users/[id] refuses a non-admin before reading the body", async () => {
    user.findUnique.mockResolvedValue({ id: "tripper-1", roles: ["TRAVELER", "TRIPPER"] });
    const res = await adminPatch(
      request("/api/admin/users/tripper-1", { roles: ["TRAVELER", "TRIPPER"], referralCommission: 100 }),
      { params: Promise.resolve({ id: "tripper-1" }) },
    );
    expect(res.status).toBe(403);
    expect(user.update).not.toHaveBeenCalled();
  });
});
