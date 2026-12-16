import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findMany: vi.fn() },
  tripperProposal: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

const issueAccessInvite = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/accessInviteTokens", () => ({ issueAccessInvite }));

const deliverTripperInviteEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper/proposal-invite.server", () => ({
  deliverTripperInviteEmail,
}));

import {
  approveProposal,
  listAdminProposals,
  rejectProposal,
  resendProposalInvite,
} from "../proposal-decisions.server";
import {
  checkDirectUpgrade,
  getActiveReferrerId,
  listReferredTravelers,
  proposeTraveler,
} from "../proposals.server";

const activeTripper = {
  roles: ["TRAVELER", "TRIPPER"],
  isActive: true,
  deactivatedAt: null,
};

function p2002() {
  return Object.assign(new Error("Unique constraint failed"), {
    code: "P2002",
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  issueAccessInvite.mockResolvedValue("plain-token");
  deliverTripperInviteEmail.mockResolvedValue(undefined);
});

describe("getActiveReferrerId", () => {
  it("returns the referrer id when the referrer is an active Tripper", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ referredByTripperId: "t1" })
      .mockResolvedValueOnce(activeTripper);
    expect(await getActiveReferrerId("u1")).toBe("t1");
  });

  it("returns null with no referrer", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      referredByTripperId: null,
    });
    expect(await getActiveReferrerId("u1")).toBeNull();
  });

  it.each([
    ["deactivated", { ...activeTripper, deactivatedAt: new Date() }],
    ["hidden", { ...activeTripper, isActive: false }],
    ["no longer a Tripper", { ...activeTripper, roles: ["TRAVELER"] }],
  ])("treats a referrer who is %s as no referrer", async (_n, referrer) => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ referredByTripperId: "t1" })
      .mockResolvedValueOnce(referrer);
    expect(await getActiveReferrerId("u1")).toBeNull();
  });
});

describe("checkDirectUpgrade", () => {
  it("allows a user with no referrer", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      referredByTripperId: null,
    });
    expect(await checkDirectUpgrade("u1")).toEqual({ allowed: true });
  });

  it("refuses a user with an active referrer and no approved proposal", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ referredByTripperId: "t1" })
      .mockResolvedValueOnce(activeTripper);
    prismaMock.tripperProposal.findMany.mockResolvedValueOnce([]);
    expect(await checkDirectUpgrade("u1")).toEqual({
      allowed: false,
      reason: "referrer_required",
    });
    expect(prismaMock.tripperProposal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "u1", status: "APPROVED" },
      }),
    );
  });

  it("allows a user with an active referrer once a proposal is approved", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ referredByTripperId: "t1" })
      .mockResolvedValueOnce(activeTripper);
    prismaMock.tripperProposal.findMany.mockResolvedValueOnce([{ id: "p1" }]);
    expect(await checkDirectUpgrade("u1")).toEqual({ allowed: true });
  });

  it("allows a user whose referrer is no longer an active Tripper", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ referredByTripperId: "t1" })
      .mockResolvedValueOnce({ ...activeTripper, isActive: false });
    expect(await checkDirectUpgrade("u1")).toEqual({ allowed: true });
  });
});

describe("proposeTraveler", () => {
  function setup(proposer: unknown, target: unknown) {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(proposer)
      .mockResolvedValueOnce(target);
  }

  it("creates a pending proposal for a traveler the caller referred", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: "t1" });
    prismaMock.tripperProposal.create.mockResolvedValueOnce({
      id: "p1",
      status: "PENDING",
    });
    const res = await proposeTraveler({ proposerId: "t1", userId: "u1" });
    expect(res).toEqual({ ok: true, proposal: { id: "p1", status: "PENDING" } });
    expect(prismaMock.tripperProposal.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { userId: "u1", proposerId: "t1" } }),
    );
  });

  it.each([
    ["deactivated", { ...activeTripper, deactivatedAt: new Date() }],
    ["hidden", { ...activeTripper, isActive: false }],
    ["not a Tripper", { ...activeTripper, roles: ["TRAVELER"] }],
    ["missing", null],
  ])("refuses a caller who is %s", async (_n, proposer) => {
    setup(proposer, { roles: ["TRAVELER"], referredByTripperId: "t1" });
    const res = await proposeTraveler({ proposerId: "t1", userId: "u1" });
    expect(res).toEqual({ ok: false, reason: "not_tripper" });
    expect(prismaMock.tripperProposal.create).not.toHaveBeenCalled();
  });

  it("refuses a user referred by someone else", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: "t2" });
    expect(await proposeTraveler({ proposerId: "t1", userId: "u1" })).toEqual({
      ok: false,
      reason: "not_referred",
    });
    expect(prismaMock.tripperProposal.create).not.toHaveBeenCalled();
  });

  it("refuses a user with no referrer and an unknown user", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: null });
    expect(await proposeTraveler({ proposerId: "t1", userId: "u1" })).toEqual({
      ok: false,
      reason: "not_referred",
    });
    setup(activeTripper, null);
    expect(await proposeTraveler({ proposerId: "t1", userId: "u9" })).toEqual({
      ok: false,
      reason: "not_referred",
    });
  });

  it("refuses someone who is already a Tripper", async () => {
    setup(activeTripper, {
      roles: ["TRAVELER", "TRIPPER"],
      referredByTripperId: "t1",
    });
    expect(await proposeTraveler({ proposerId: "t1", userId: "u1" })).toEqual({
      ok: false,
      reason: "already_tripper",
    });
  });

  it("refuses a traveler whose approved invite is still open", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: "t1" });
    prismaMock.tripperProposal.findFirst.mockResolvedValueOnce({ id: "p0" });
    expect(await proposeTraveler({ proposerId: "t1", userId: "u1" })).toEqual({
      ok: false,
      reason: "already_pending",
    });
    expect(prismaMock.tripperProposal.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "u1", status: "APPROVED" } }),
    );
    expect(prismaMock.tripperProposal.create).not.toHaveBeenCalled();
  });

  it("maps the database unique violation to already_pending", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: "t1" });
    prismaMock.tripperProposal.create.mockRejectedValueOnce(p2002());
    expect(await proposeTraveler({ proposerId: "t1", userId: "u1" })).toEqual({
      ok: false,
      reason: "already_pending",
    });
  });

  it("rethrows unexpected database errors", async () => {
    setup(activeTripper, { roles: ["TRAVELER"], referredByTripperId: "t1" });
    prismaMock.tripperProposal.create.mockRejectedValueOnce(new Error("boom"));
    await expect(
      proposeTraveler({ proposerId: "t1", userId: "u1" }),
    ).rejects.toThrow("boom");
  });
});

describe("listReferredTravelers", () => {
  it("returns only id, name and state, with rejected users proposable again", async () => {
    prismaMock.user.findMany.mockResolvedValueOnce([
      { id: "a", name: "Ana", roles: ["TRAVELER"] },
      { id: "b", name: "Beto", roles: ["TRAVELER"] },
      { id: "c", name: "Cami", roles: ["TRAVELER"] },
      { id: "d", name: "Dani", roles: ["TRAVELER"] },
      { id: "e", name: "Eli", roles: ["TRAVELER", "TRIPPER"] },
    ]);
    prismaMock.tripperProposal.findMany.mockResolvedValueOnce([
      { userId: "b", status: "PENDING", createdAt: new Date(3) },
      { userId: "c", status: "APPROVED", createdAt: new Date(2) },
      { userId: "d", status: "REJECTED", createdAt: new Date(1) },
      { userId: "d", status: "REJECTED", createdAt: new Date(0) },
    ]);
    const rows = await listReferredTravelers("t1");
    expect(rows).toEqual([
      { id: "a", name: "Ana", state: "available" },
      { id: "b", name: "Beto", state: "pending" },
      { id: "c", name: "Cami", state: "approved" },
      { id: "d", name: "Dani", state: "rejected" },
    ]);
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { referredByTripperId: "t1" },
        select: { id: true, name: true, roles: true },
      }),
    );
  });
});

describe("approveProposal", () => {
  const pending = { id: "p1", userId: "u1", status: "PENDING" };

  it("claims the proposal once, then issues and sends the existing Tripper invitation", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(pending);
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "en",
      roles: ["TRAVELER"],
    });
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await approveProposal("p1", "admin-1")).toEqual({ ok: true });
    expect(prismaMock.tripperProposal.updateMany).toHaveBeenCalledWith({
      where: { id: "p1", status: "PENDING" },
      data: expect.objectContaining({
        status: "APPROVED",
        decidedById: "admin-1",
      }),
    });
    expect(issueAccessInvite).toHaveBeenCalledWith("u@x.com", "TRIPPER");
    expect(deliverTripperInviteEmail).toHaveBeenCalledWith(
      "u@x.com",
      "plain-token",
      "en",
    );
    expect(prismaMock.tripperProposal.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { inviteSentAt: expect.any(Date) },
    });
  });

  it("never grants the role", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(pending);
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 1 });
    await approveProposal("p1", "admin-1");
    expect(prismaMock.user).not.toHaveProperty("update");
  });

  it("sends nothing when another admin already decided it", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(pending);
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await approveProposal("p1", "admin-2")).toEqual({
      ok: false,
      reason: "already_decided",
    });
    expect(issueAccessInvite).not.toHaveBeenCalled();
    expect(deliverTripperInviteEmail).not.toHaveBeenCalled();
  });

  it("two simultaneous approvals send exactly one invitation", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValue(pending);
    prismaMock.user.findUnique.mockResolvedValue({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    prismaMock.tripperProposal.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const [a, b] = await Promise.all([
      approveProposal("p1", "admin-1"),
      approveProposal("p1", "admin-2"),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(deliverTripperInviteEmail).toHaveBeenCalledTimes(1);
  });

  it("returns not_found for an unknown proposal", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(null);
    expect(await approveProposal("nope", "admin-1")).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("refuses to approve for someone who is already a Tripper", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(pending);
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER", "TRIPPER"],
    });
    expect(await approveProposal("p1", "admin-1")).toEqual({
      ok: false,
      reason: "already_tripper",
    });
    expect(prismaMock.tripperProposal.updateMany).not.toHaveBeenCalled();
  });

  it("keeps the approval and reports email_failed when the email fails, leaving inviteSentAt unset", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(pending);
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 1 });
    deliverTripperInviteEmail.mockRejectedValueOnce(new Error("resend down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await approveProposal("p1", "admin-1")).toEqual({
      ok: false,
      reason: "email_failed",
    });
    expect(prismaMock.tripperProposal.update).not.toHaveBeenCalled();
  });
});

describe("rejectProposal", () => {
  it("rejects a pending proposal once", async () => {
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await rejectProposal("p1", "admin-1")).toEqual({ ok: true });
    expect(prismaMock.tripperProposal.updateMany).toHaveBeenCalledWith({
      where: { id: "p1", status: "PENDING" },
      data: expect.objectContaining({
        status: "REJECTED",
        decidedById: "admin-1",
      }),
    });
  });

  it("reports already_decided on a second click", async () => {
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 0 });
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce({ id: "p1" });
    expect(await rejectProposal("p1", "admin-1")).toEqual({
      ok: false,
      reason: "already_decided",
    });
  });

  it("reports not_found for an unknown id", async () => {
    prismaMock.tripperProposal.updateMany.mockResolvedValueOnce({ count: 0 });
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce(null);
    expect(await rejectProposal("nope", "admin-1")).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});

describe("resendProposalInvite", () => {
  it("reissues the invitation for an approved proposal and records the send", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce({
      id: "p1",
      userId: "u1",
      status: "APPROVED",
    });
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    expect(await resendProposalInvite("p1")).toEqual({ ok: true });
    expect(issueAccessInvite).toHaveBeenCalledWith("u@x.com", "TRIPPER");
    expect(prismaMock.tripperProposal.update).toHaveBeenCalled();
  });

  it("refuses a proposal that is not approved", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce({
      id: "p1",
      userId: "u1",
      status: "PENDING",
    });
    expect(await resendProposalInvite("p1")).toEqual({
      ok: false,
      reason: "not_approved",
    });
    expect(deliverTripperInviteEmail).not.toHaveBeenCalled();
  });

  it("refuses once the user is already a Tripper", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce({
      id: "p1",
      userId: "u1",
      status: "APPROVED",
    });
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER", "TRIPPER"],
    });
    expect(await resendProposalInvite("p1")).toEqual({
      ok: false,
      reason: "already_tripper",
    });
  });

  it("reports email_failed when sending fails again", async () => {
    prismaMock.tripperProposal.findUnique.mockResolvedValueOnce({
      id: "p1",
      userId: "u1",
      status: "APPROVED",
    });
    prismaMock.user.findUnique.mockResolvedValueOnce({
      email: "u@x.com",
      locale: "es",
      roles: ["TRAVELER"],
    });
    deliverTripperInviteEmail.mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await resendProposalInvite("p1")).toEqual({
      ok: false,
      reason: "email_failed",
    });
  });
});

describe("listAdminProposals", () => {
  it("lists pending proposals and approved ones whose email failed, with proposer and proposed names", async () => {
    const createdAt = new Date("2026-12-01T00:00:00Z");
    prismaMock.tripperProposal.findMany.mockResolvedValueOnce([
      {
        id: "p1",
        status: "PENDING",
        createdAt,
        inviteSentAt: null,
        user: { id: "u1", name: "Ana", email: "a@x.com" },
        proposer: { id: "t1", name: "Tito" },
      },
      {
        id: "p2",
        status: "APPROVED",
        createdAt,
        inviteSentAt: null,
        user: { id: "u2", name: "Beto", email: "b@x.com" },
        proposer: null,
      },
    ]);
    const rows = await listAdminProposals();
    expect(prismaMock.tripperProposal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { status: "PENDING" },
            { status: "APPROVED", inviteSentAt: null },
          ],
        },
      }),
    );
    expect(rows).toEqual([
      {
        id: "p1",
        status: "PENDING",
        createdAt: createdAt.toISOString(),
        user: { id: "u1", name: "Ana", email: "a@x.com" },
        proposer: { id: "t1", name: "Tito" },
      },
      {
        id: "p2",
        status: "APPROVED",
        createdAt: createdAt.toISOString(),
        user: { id: "u2", name: "Beto", email: "b@x.com" },
        proposer: null,
      },
    ]);
  });
});
