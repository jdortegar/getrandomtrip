import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  generateUniqueTripperSlug: vi.fn().mockResolvedValue("slug"),
}));
vi.mock("@/lib/auth/accessInviteTokens", () => ({
  issueAccessInvite: vi.fn().mockResolvedValue("tok"),
}));
vi.mock("@/lib/email", () => ({ sendAccessInviteEmail: vi.fn() }));
const checkDirectUpgrade = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper/proposals.server", () => ({ checkDirectUpgrade }));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { issueAccessInvite } from "@/lib/auth/accessInviteTokens";
import { sendAccessInviteEmail } from "@/lib/email";
import { PATCH } from "../route";
import { POST as invite } from "../invite-tripper/route";

const find = prisma.user.findUnique as ReturnType<typeof vi.fn>;
const update = prisma.user.update as ReturnType<typeof vi.fn>;
const props = { params: Promise.resolve({ id: "target-1" }) };

function patch(body: unknown) {
  return new NextRequest("http://localhost/api/admin/users/target-1", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function mockTarget(roles: string[]) {
  find.mockImplementation(async ({ where }: { where: { id: string } }) =>
    where.id === "admin-1"
      ? { id: "admin-1", roles: ["ADMIN", "TRAVELER"] }
      : {
          id: "target-1",
          name: "Ana",
          email: "a@x.com",
          locale: "es",
          roles,
          tripperSlug: "ana",
        },
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  (getServerSession as ReturnType<typeof vi.fn>).mockResolvedValue({
    user: { id: "admin-1" },
  });
  (issueAccessInvite as ReturnType<typeof vi.fn>).mockResolvedValue("tok");
  update.mockResolvedValue({ id: "target-1", roles: ["TRAVELER", "TRIPPER"] });
});

describe("PATCH /api/admin/users/[id] adding the Tripper role", () => {
  it("is refused with 409 for a user with an active referrer and no approved proposal", async () => {
    mockTarget(["TRAVELER"]);
    checkDirectUpgrade.mockResolvedValue({
      allowed: false,
      reason: "referrer_required",
    });
    const res = await PATCH(patch({ roles: ["TRAVELER", "TRIPPER"] }), props);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("referrer_required");
    expect(checkDirectUpgrade).toHaveBeenCalledWith("target-1");
    expect(update).not.toHaveBeenCalled();
  });

  it("still works for a user with no referrer or an approved proposal", async () => {
    mockTarget(["TRAVELER"]);
    checkDirectUpgrade.mockResolvedValue({ allowed: true });
    const res = await PATCH(patch({ roles: ["TRAVELER", "TRIPPER"] }), props);
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalled();
  });

  it("does not block editing an existing Tripper, even with an active referrer", async () => {
    mockTarget(["TRAVELER", "TRIPPER"]);
    checkDirectUpgrade.mockResolvedValue({
      allowed: false,
      reason: "referrer_required",
    });
    const res = await PATCH(
      patch({ roles: ["TRAVELER", "TRIPPER"], commission: 20 }),
      props,
    );
    expect(res.status).toBe(200);
    expect(checkDirectUpgrade).not.toHaveBeenCalled();
  });

  it("does not block removing the Tripper role", async () => {
    mockTarget(["TRAVELER", "TRIPPER"]);
    checkDirectUpgrade.mockResolvedValue({
      allowed: false,
      reason: "referrer_required",
    });
    const res = await PATCH(patch({ roles: ["TRAVELER"] }), props);
    expect(res.status).toBe(200);
    expect(checkDirectUpgrade).not.toHaveBeenCalled();
  });
});

describe("POST /api/admin/users/[id]/invite-tripper", () => {
  const req = () =>
    new Request("http://localhost/x", {
      method: "POST",
    }) as unknown as NextRequest;

  it("is refused with 409 for a user with an active referrer and no approved proposal", async () => {
    mockTarget(["TRAVELER"]);
    checkDirectUpgrade.mockResolvedValue({
      allowed: false,
      reason: "referrer_required",
    });
    const res = await invite(req(), props);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("referrer_required");
    expect(issueAccessInvite).not.toHaveBeenCalled();
    expect(sendAccessInviteEmail).not.toHaveBeenCalled();
  });

  it("still invites a user with no referrer", async () => {
    mockTarget(["TRAVELER"]);
    checkDirectUpgrade.mockResolvedValue({ allowed: true });
    const res = await invite(req(), props);
    expect(res.status).toBe(200);
    expect(issueAccessInvite).toHaveBeenCalledWith("a@x.com", "TRIPPER");
  });
});
