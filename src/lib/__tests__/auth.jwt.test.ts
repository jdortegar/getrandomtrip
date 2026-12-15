import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ──────────────────────────────────────────────────────────────────
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
  },
}));

vi.mock("bcryptjs", () => ({
  default: { compare: vi.fn() },
}));

vi.mock("@/lib/auth/verificationTokens", () => ({
  issueVerificationToken: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendWelcomeEmail: vi.fn(),
  sendVerificationEmail: vi.fn(),
}));

vi.mock("@/lib/auth/accessInviteTokens", () => ({
  peekAccessInvite: vi.fn(),
  consumeAccessInvite: vi.fn(),
  resolveOAuthInviteGrant: vi.fn(),
  ACCESS_INVITE_COOKIE: "grt_tripper_invite",
}));

vi.mock("@/lib/travelers/travelerInviteTokens", () => ({
  hasLiveTravelerInviteGrant: vi.fn(),
  TRAVELER_INVITE_COOKIE: "grt_traveler_invite",
}));

import { prisma } from "@/lib/prisma";

async function getJwtCallback() {
  const mod = await import("../auth");
  return mod.authOptions.callbacks!.jwt!;
}


describe("jwt() callback — no referral claim, client updates are refresh-only", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sign-in sets no referral claim and does not look up the referrer", async () => {
    const jwt = await getJwtCallback();
    const token = await jwt({
      token: {},
      user: { id: "user-1", email: "ana@example.com" },
    } as unknown as Parameters<typeof jwt>[0]);

    expect(token.id).toBe("user-1");
    expect(token).not.toHaveProperty("referredByTripperSlug");
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("an update ignores client-supplied fields and adds no claim", async () => {
    const jwt = await getJwtCallback();
    const token = await jwt({
      token: { id: "user-1" },
      trigger: "update",
      session: { refreshedAt: 12345, referredByTripperSlug: "rival" },
    } as unknown as Parameters<typeof jwt>[0]);

    expect(token).toEqual({ id: "user-1" });
  });
});
