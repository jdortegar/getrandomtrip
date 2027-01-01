import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

type RouteModule = typeof import("../route");

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/db/tripper-queries", () => ({
  generateUniqueTripperSlug: vi.fn().mockResolvedValue("some-slug"),
}));

const { announcePreparedProfile, refreshPublicContent } = vi.hoisted(() => ({
  announcePreparedProfile: vi.fn(),
  refreshPublicContent: vi.fn(),
}));
vi.mock("@/lib/tripper-profile/publication.server", () => ({ announcePreparedProfile }));
vi.mock("@/lib/cache/publicContent", () => ({ refreshPublicContent }));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

const mockSession = (userId: string) => ({
  user: { id: userId, email: "admin@example.com" },
});
const mockAdminCaller = (id: string) => ({ id, roles: ["ADMIN"] });

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/admin/users/target-1", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function makeProps(id = "target-1") {
  return { params: Promise.resolve({ id }) };
}

describe("PATCH /api/admin/users/[id] — commission", () => {
  let PATCH: RouteModule["PATCH"];

  beforeEach(async () => {
    vi.resetAllMocks();
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminCaller("admin-1"),
    );
    (prisma.user.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "target-1",
      roles: ["TRAVELER", "TRIPPER"],
      tripperSlug: "some-slug",
      commission: 0.2,
    });
    const mod = (await import("../route")) as RouteModule;
    PATCH = mod.PATCH;
  });

  it("converts a valid whole-percent commission to a fraction before writing", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 20 }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.commission).toBe(0.2);
  });

  it("rejects an out-of-range commission with 400 and never calls update", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 150 }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects a non-integer commission with 400 and never calls update", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 12.5 }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects a string commission with 400 and never calls update", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: "20" }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("omits commission from the update data when absent from the body", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"] }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect("commission" in updateArgs.data).toBe(false);
  });

  it("converts a valid whole-percent referral commission to a fraction before writing", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], referralCommission: 8 }),
      makeProps(),
    );
    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.referralCommission).toBe(0.08);
    expect("commission" in updateArgs.data).toBe(false);
  });

  it("keeps an explicit 0% referral commission as 0, not as the default", async () => {
    await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], referralCommission: 0 }),
      makeProps(),
    );
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.referralCommission).toBe(0);
  });

  it.each([150, -1, 12.5, "5"])(
    "rejects an invalid referral commission (%s) with 400 and never calls update",
    async (value) => {
      const res = await PATCH(
        makeRequest({ roles: ["TRAVELER", "TRIPPER"], referralCommission: value }),
        makeProps(),
      );
      expect(res.status).toBe(400);
      expect(prisma.user.update).not.toHaveBeenCalled();
    },
  );

  it("an invalid referral commission rejects the whole request, roles included", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 20, referralCommission: 101 }),
      makeProps(),
    );
    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("omits the referral commission from the update data when absent or null", async () => {
    await PATCH(makeRequest({ roles: ["TRAVELER", "TRIPPER"] }), makeProps());
    await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], referralCommission: null }),
      makeProps(),
    );
    for (const call of (prisma.user.update as ReturnType<typeof vi.fn>).mock.calls) {
      expect("referralCommission" in call[0].data).toBe(false);
    }
  });

  it("returns the stored referral commission so the form can show it", async () => {
    await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], referralCommission: 8 }),
      makeProps(),
    );
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.select.referralCommission).toBe(true);
  });

  it("still returns 401 when session is missing", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 20 }),
      makeProps(),
    );
    expect(res.status).toBe(401);
  });

  it("still returns 403 for a non-admin caller", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-1",
      roles: ["TRAVELER"],
    });
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"], commission: 20 }),
      makeProps(),
    );
    expect(res.status).toBe(403);
  });
});

describe("PATCH /api/admin/users/[id] — tripperSince", () => {
  let PATCH: RouteModule["PATCH"];

  beforeEach(async () => {
    vi.resetAllMocks();
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "target-1",
      roles: ["TRAVELER", "TRIPPER"],
      tripperSlug: "some-slug",
      commission: null,
    });
    const mod = (await import("../route")) as RouteModule;
    PATCH = mod.PATCH;
  });

  it("sets tripperSince when granting TRIPPER to a user who didn't already have it", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(mockAdminCaller("admin-1")) // caller lookup
      .mockResolvedValueOnce({
        name: "Alice",
        roles: ["TRAVELER"],
        tripperSlug: null,
      }); // target lookup

    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"] }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.tripperSince).toBeInstanceOf(Date);
  });

  it("refreshes the public pages even if announcing the profile fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    (prisma.user.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(mockAdminCaller("admin-1"))
      .mockResolvedValue({ name: "Ana", roles: ["TRAVELER"], tripperSlug: "ana" });
    announcePreparedProfile.mockRejectedValue(new Error("email down"));

    await PATCH(makeRequest({ roles: ["TRAVELER", "TRIPPER"] }), makeProps());

    expect(announcePreparedProfile).toHaveBeenCalledOnce();
    expect(refreshPublicContent).toHaveBeenCalledOnce();
  });

  it("does not set tripperSince when the target already has TRIPPER", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(mockAdminCaller("admin-1")) // caller lookup
      .mockResolvedValueOnce({
        name: "Bob",
        roles: ["TRAVELER", "TRIPPER"],
        tripperSlug: "bob-slug",
      }); // target lookup

    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"] }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.tripperSince).toBeUndefined();
  });

  it("does not touch tripperSince when TRIPPER isn't in the target roles at all", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      mockAdminCaller("admin-1"),
    ); // caller lookup only — target lookup is skipped since roles has no TRIPPER

    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER"] }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.tripperSince).toBeUndefined();
  });
});

describe("PATCH /api/admin/users/[id] — self-demote guard", () => {
  let PATCH: RouteModule["PATCH"];

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = (await import("../route")) as RouteModule;
    PATCH = mod.PATCH;
  });

  it("rejects an admin removing their own ADMIN role with 400 and never calls update", async () => {
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminCaller("admin-1"),
    );

    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER"] }),
      makeProps("admin-1"),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/admin/users/[id] — priceOverrides", () => {
  let PATCH: RouteModule["PATCH"];

  beforeEach(async () => {
    vi.resetAllMocks();
    (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockSession("admin-1"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockAdminCaller("admin-1"),
    );
    (prisma.user.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "target-1",
      roles: ["TRAVELER", "TRIPPER"],
      tripperSlug: "some-slug",
      commission: 0.2,
      tripperPriceOverrides: { couple: { essenza: 220 } },
    });
    const mod = (await import("../route")) as RouteModule;
    PATCH = mod.PATCH;
  });

  it("persists a valid grid atomically alongside roles/commission in one update call", async () => {
    const res = await PATCH(
      makeRequest({
        commission: 20,
        priceOverrides: { couple: { essenza: 220 } },
        roles: ["TRAVELER", "TRIPPER"],
      }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(updateArgs.data.tripperPriceOverrides).toEqual({
      couple: { essenza: 220 },
    });
    expect(updateArgs.data.commission).toBe(0.2);
  });

  it("rejects an invalid cell with 400 and never calls update (nothing written)", async () => {
    const res = await PATCH(
      makeRequest({
        priceOverrides: { couple: { essenza: -50 } },
        roles: ["TRAVELER", "TRIPPER"],
      }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects an override on a not-offered pair with 400 and never calls update", async () => {
    const res = await PATCH(
      makeRequest({
        priceOverrides: { honeymoon: { essenza: 100 } },
        roles: ["TRAVELER", "TRIPPER"],
      }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects priceOverrides for a non-tripper target with 400 and never calls update", async () => {
    const res = await PATCH(
      makeRequest({
        priceOverrides: { couple: { essenza: 220 } },
        roles: ["TRAVELER"],
      }),
      makeProps(),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("omits tripperPriceOverrides from the update data when priceOverrides is absent from the body", async () => {
    const res = await PATCH(
      makeRequest({ roles: ["TRAVELER", "TRIPPER"] }),
      makeProps(),
    );

    expect(res.status).toBe(200);
    const updateArgs = (prisma.user.update as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect("tripperPriceOverrides" in updateArgs.data).toBe(false);
  });
});
