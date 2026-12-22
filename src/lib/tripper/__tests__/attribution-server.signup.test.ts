import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
  },
}));

const cookieStore = new Map<string, { value: string }>();
const deleteMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => cookieStore.get(name),
    delete: (name: string) => {
      deleteMock(name);
      cookieStore.delete(name);
    },
  }),
}));

process.env.NEXTAUTH_SECRET = "test-secret-for-attribution-signup";

import { prisma } from "@/lib/prisma";
import {
  GRT_REFERRAL_CHOICE_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  REFERRAL_CHOICE_NONE,
  getAttributionSecret,
  signAttribution,
} from "@/lib/tripper/attribution";
import {
  consumeReferralChoice,
  readFirstTripperPointer,
  readReferralChoice,
  resolveFirstTripper,
  resolveSignupReferrerId,
} from "../attribution-server";

const findUniqueMock = prisma.user.findUnique as ReturnType<typeof vi.fn>;

async function setCookie(name: string, slug: string) {
  cookieStore.set(name, {
    value: await signAttribution(slug, getAttributionSecret(), 3600),
  });
}

/** Live trippers by slug; anything else is not found. */
function liveTrippers(table: Record<string, { id: string; name: string; isActive?: boolean }>) {
  findUniqueMock.mockImplementation(
    async ({ where }: { where: { tripperSlug: string } }) => {
      const row = table[where.tripperSlug];
      return row ? { isActive: true, ...row } : null;
    },
  );
}

describe("first-Tripper cookie reads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStore.clear();
  });

  it("readFirstTripperPointer reads only grt_tripper_first", async () => {
    await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "pedro");
    expect(await readFirstTripperPointer()).toBeNull();
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    expect(await readFirstTripperPointer()).toBe("juana");
  });
});

describe("resolveFirstTripper — a dead first Tripper must not block a later live one", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStore.clear();
  });

  it("returns the first Tripper when still live, even if a newer link exists", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "pedro");
    liveTrippers({
      juana: { id: "u-juana", name: "Juana" },
      pedro: { id: "u-pedro", name: "Pedro" },
    });

    expect(await resolveFirstTripper()).toEqual({
      slug: "juana",
      id: "u-juana",
      name: "Juana",
      source: "first",
    });
  });

  it("falls back to the newest live link when the first Tripper is deactivated", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "pedro");
    liveTrippers({
      juana: { id: "u-juana", name: "Juana", isActive: false },
      pedro: { id: "u-pedro", name: "Pedro" },
    });

    expect(await resolveFirstTripper()).toEqual({
      slug: "pedro",
      id: "u-pedro",
      name: "Pedro",
      source: "last-seen",
    });
  });

  it("returns null when neither is live", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "pedro");
    liveTrippers({});
    expect(await resolveFirstTripper()).toBeNull();
  });

  it("returns null without touching the database when there are no cookies", async () => {
    expect(await resolveFirstTripper()).toBeNull();
    expect(findUniqueMock).not.toHaveBeenCalled();
  });
});

describe("readReferralChoice / consumeReferralChoice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStore.clear();
  });

  it("is undefined when absent, null for an explicit none, the slug otherwise", async () => {
    expect(await readReferralChoice()).toBeUndefined();
    await setCookie(GRT_REFERRAL_CHOICE_COOKIE, REFERRAL_CHOICE_NONE);
    expect(await readReferralChoice()).toBeNull();
    await setCookie(GRT_REFERRAL_CHOICE_COOKIE, "juana");
    expect(await readReferralChoice()).toBe("juana");
  });

  it("treats a tampered choice cookie as absent", async () => {
    cookieStore.set(GRT_REFERRAL_CHOICE_COOKIE, { value: "v1.juana.9999999999.forged" });
    expect(await readReferralChoice()).toBeUndefined();
  });

  it("consume returns the choice and deletes the cookie so it cannot affect another signup", async () => {
    await setCookie(GRT_REFERRAL_CHOICE_COOKIE, "juana");
    expect(await consumeReferralChoice()).toBe("juana");
    expect(deleteMock).toHaveBeenCalledWith(GRT_REFERRAL_CHOICE_COOKIE);
    expect(await readReferralChoice()).toBeUndefined();
  });
});

describe("resolveSignupReferrerId — precedence: explicit choice, then first Tripper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStore.clear();
  });

  it("an explicit slug beats the first-Tripper cookie", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    liveTrippers({
      juana: { id: "u-juana", name: "Juana" },
      pedro: { id: "u-pedro", name: "Pedro" },
    });
    expect(await resolveSignupReferrerId("pedro")).toBe("u-pedro");
  });

  it("an explicit none never falls back to the first-Tripper cookie", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    liveTrippers({ juana: { id: "u-juana", name: "Juana" } });
    expect(await resolveSignupReferrerId(null)).toBeNull();
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it("no choice falls back to the first Tripper", async () => {
    await setCookie(GRT_TRIPPER_FIRST_COOKIE, "juana");
    await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "pedro");
    liveTrippers({
      juana: { id: "u-juana", name: "Juana" },
      pedro: { id: "u-pedro", name: "Pedro" },
    });
    expect(await resolveSignupReferrerId(undefined)).toBe("u-juana");
  });

  it("an explicit slug that is not live yields no referrer", async () => {
    liveTrippers({ pedro: { id: "u-pedro", name: "Pedro", isActive: false } });
    expect(await resolveSignupReferrerId("pedro")).toBeNull();
  });
});
