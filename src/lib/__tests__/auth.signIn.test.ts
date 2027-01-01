import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ──────────────────────────────────────────────────────────────────
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    waitlistEntry: { deleteMany: vi.fn() },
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

vi.mock("@/lib/tripper/attribution-server", () => ({
  consumeReferralChoice: vi.fn(),
  resolveSignupReferrerId: vi.fn(),
  stampReferral: vi.fn(),
}));

vi.mock("@/lib/tripper/ensure-slug.server", () => ({
  ensureTripperSlug: vi.fn(),
}));

const refreshPublicContent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/cache/publicContent", () => ({ refreshPublicContent }));

import { cookies } from "next/headers";
import { ensureTripperSlug } from "@/lib/tripper/ensure-slug.server";
import { prisma } from "@/lib/prisma";
import {
  peekAccessInvite,
  consumeAccessInvite,
  resolveOAuthInviteGrant,
} from "@/lib/auth/accessInviteTokens";
import {
  consumeReferralChoice,
  resolveSignupReferrerId,
  stampReferral,
} from "@/lib/tripper/attribution-server";

const consumeReferralChoiceMock = consumeReferralChoice as ReturnType<
  typeof vi.fn
>;
const resolveSignupReferrerIdMock = resolveSignupReferrerId as ReturnType<
  typeof vi.fn
>;
const stampReferralMock = stampReferral as ReturnType<typeof vi.fn>;

// ── Helpers ────────────────────────────────────────────────────────────────
function makeCookieStore(value: string | undefined) {
  return {
    get: vi.fn().mockReturnValue(value !== undefined ? { value } : undefined),
  };
}

async function getSignInCallback() {
  const mod = await import("../auth");
  return mod.authOptions.callbacks!.signIn!;
}

describe("signIn() callback — OAuth create branch grantAccess/grantTripper split (design ADR 5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("SITE_ACCESS invite: stamps siteAccessGrantedAt at create, grants no TRIPPER role, consumes token + cleans up waitlist", async () => {
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore("good-token"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (peekAccessInvite as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      email: "dave@example.com",
      kind: "SITE_ACCESS",
    });
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(
      true,
    );
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-1",
      email: "dave@example.com",
    });

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "dave@example.com", name: "Dave", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(ensureTripperSlug).not.toHaveBeenCalled();
    expect(result).toBe(true);
    const createArgs = (prisma.user.create as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(createArgs.data.siteAccessGrantedAt).toBeInstanceOf(Date);
    expect(createArgs.data.roles).toBeUndefined();
    expect(createArgs.data.tripperSince).toBeUndefined();
    expect(consumeAccessInvite).toHaveBeenCalledWith("good-token");
    expect(prisma.waitlistEntry.deleteMany).toHaveBeenCalledWith({
      where: { email: "dave@example.com" },
    });
  });

  it("TRIPPER invite: grants role + tripperSince + stamp at create, consumes token + cleans up waitlist", async () => {
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore("good-token"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (peekAccessInvite as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      email: "erin@example.com",
      kind: "TRIPPER",
    });
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(
      true,
    );
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-2",
      email: "erin@example.com",
    });

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "erin@example.com", name: "Erin", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    const createArgs = (prisma.user.create as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(ensureTripperSlug).toHaveBeenCalled();
    expect(createArgs.data.roles).toEqual(["TRAVELER", "TRIPPER"]);
    expect(createArgs.data.tripperSince).toBeInstanceOf(Date);
    expect(createArgs.data.siteAccessGrantedAt).toBeInstanceOf(Date);
    expect(consumeAccessInvite).toHaveBeenCalledWith("good-token");
    expect(prisma.waitlistEntry.deleteMany).toHaveBeenCalledWith({
      where: { email: "erin@example.com" },
    });
  });

  it("email mismatch: no role or siteAccessGrantedAt grant applied, invite stays unconsumed", async () => {
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore("stale-token"),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (peekAccessInvite as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      email: "bob@example.com",
      kind: "TRIPPER",
    });
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(
      false,
    );
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-3",
      email: "someone-else@example.com",
    });

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: {
        email: "someone-else@example.com",
        name: "Someone",
        image: null,
      },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    const createArgs = (prisma.user.create as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(createArgs.data.roles).toBeUndefined();
    expect(createArgs.data.siteAccessGrantedAt).toBeUndefined();
    expect(consumeAccessInvite).not.toHaveBeenCalled();
    expect(prisma.waitlistEntry.deleteMany).not.toHaveBeenCalled();
  });
});

describe("signIn() callback — Google new-user creation stamps referral: explicit choice, then first Tripper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("with no explicit choice, Google new-user creation falls back to the first Tripper and stamps referredByTripperId being stamped", async () => {
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore(undefined),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(
      false,
    );
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-6",
      email: "gina@example.com",
    });
    consumeReferralChoiceMock.mockResolvedValue(undefined);
    resolveSignupReferrerIdMock.mockResolvedValue("tripper-carla-id");

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "gina@example.com", name: "Gina", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    expect(consumeReferralChoiceMock).toHaveBeenCalled();
    expect(resolveSignupReferrerIdMock).toHaveBeenCalledWith(undefined);
    expect(stampReferralMock).toHaveBeenCalledWith(
      "user-6",
      "tripper-carla-id",
    );
  });

  it("no choice and no live first Tripper at Google new-user creation stamps no referral", async () => {
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore(undefined),
    );
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(
      false,
    );
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-7",
      email: "hank@example.com",
    });
    consumeReferralChoiceMock.mockResolvedValue(undefined);
    resolveSignupReferrerIdMock.mockResolvedValue(null);

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "hank@example.com", name: "Hank", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    expect(stampReferralMock).toHaveBeenCalledWith("user-7", null);
  });
});

describe("signIn() callback — Google signup honors the carried picker choice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeCookieStore(undefined),
    );
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(false);
  });

  async function googleSignIn(email: string) {
    const signIn = await getSignInCallback();
    return signIn({
      user: { email, name: "Ana", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);
  }

  it("an explicit slug choice is resolved instead of the first Tripper", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "u-1", email: "a@x.com" });
    consumeReferralChoiceMock.mockResolvedValue("pedro");
    resolveSignupReferrerIdMock.mockResolvedValue("tripper-pedro-id");

    await googleSignIn("a@x.com");

    expect(resolveSignupReferrerIdMock).toHaveBeenCalledWith("pedro");
    expect(stampReferralMock).toHaveBeenCalledWith("u-1", "tripper-pedro-id");
  });

  it("an explicit none (carried as null) is passed through so no fallback happens", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "u-2", email: "b@x.com" });
    consumeReferralChoiceMock.mockResolvedValue(null);
    resolveSignupReferrerIdMock.mockResolvedValue(null);

    await googleSignIn("b@x.com");

    expect(resolveSignupReferrerIdMock).toHaveBeenCalledWith(null);
    expect(stampReferralMock).toHaveBeenCalledWith("u-2", null);
  });

  it("signing in to an EXISTING account never stamps a referrer and leaves the choice alone", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "u-3",
      email: "c@x.com",
      emailVerified: new Date(),
      deactivatedAt: null,
    });
    consumeReferralChoiceMock.mockResolvedValue("pedro");

    await googleSignIn("c@x.com");

    expect(stampReferralMock).not.toHaveBeenCalled();
    expect(resolveSignupReferrerIdMock).not.toHaveBeenCalled();
    expect(consumeReferralChoiceMock).not.toHaveBeenCalled();
  });
});

describe("signIn() callback — reactivates a self-deactivated account on next sign-in", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("existing user with deactivatedAt set: clears deactivatedAt and restores isActive", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-4",
      email: "returning@example.com",
      deactivatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "returning@example.com", name: "Returning", image: null },
      account: { provider: "credentials" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      data: { deactivatedAt: null, isActive: true },
      where: { id: "user-4" },
    });
    expect(refreshPublicContent).toHaveBeenCalledOnce();
  });

  it("existing user without deactivatedAt: does not call update", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "user-5",
      email: "active@example.com",
      deactivatedAt: null,
    });

    const signIn = await getSignInCallback();
    const result = await signIn({
      user: { email: "active@example.com", name: "Active", image: null },
      account: { provider: "credentials" },
    } as unknown as Parameters<typeof signIn>[0]);

    expect(result).toBe(true);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(refreshPublicContent).not.toHaveBeenCalled();
  });
});

describe("signIn() callback — Google verifies the email (T12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (cookies as ReturnType<typeof vi.fn>).mockResolvedValue(makeCookieStore(undefined));
    consumeReferralChoiceMock.mockResolvedValue(undefined);
    resolveSignupReferrerIdMock.mockResolvedValue(null);
  });

  async function googleSignIn() {
    const signIn = await getSignInCallback();
    return signIn({
      user: { email: "jane@example.com", name: "Jane", image: null },
      account: { provider: "google" },
    } as unknown as Parameters<typeof signIn>[0]);
  }

  it("creates new Google users already verified", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "u", email: "jane@example.com" });
    (resolveOAuthInviteGrant as ReturnType<typeof vi.fn>).mockReturnValue(false);

    expect(await googleSignIn()).toBe(true);
    expect((prisma.user.create as ReturnType<typeof vi.fn>).mock.calls[0][0].data.emailVerified).toBeInstanceOf(Date);
  });

  it("marks an existing, still-unverified account verified when it signs in with Google", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "u-1", email: "jane@example.com", emailVerified: null, deactivatedAt: null,
    });

    expect(await googleSignIn()).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "u-1" },
      data: { emailVerified: expect.any(Date), password: null },
    });
  });

  it("drops the unverified account's password so a pre-registered attacker cannot log in after Google verifies it", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "u-1", email: "jane@example.com", emailVerified: null, deactivatedAt: null,
      password: "$2b$10$attacker-chosen-hash",
    });

    await googleSignIn();

    const updateData = (prisma.user.update as ReturnType<typeof vi.fn>).mock.calls[0][0].data;
    expect(updateData.password).toBeNull();
  });

  it("leaves an already-verified account's timestamp alone", async () => {
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "u-1", email: "jane@example.com", emailVerified: new Date("2026-01-01"), deactivatedAt: null,
    });

    await googleSignIn();

    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
