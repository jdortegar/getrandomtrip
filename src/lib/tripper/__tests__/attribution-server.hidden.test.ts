import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());
const pointers = vi.hoisted(() => ({ value: "zoe" }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));
vi.mock("@/lib/db/tripper-queries", () => ({ getTripperJourneyContext: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: pointers.value }) }) }));
vi.mock("@/lib/tripper/attribution", async (original) => ({
  ...(await original<typeof import("@/lib/tripper/attribution")>()),
  verifyAttribution: async (value: string) => value,
}));

import { resolveFirstTripper, resolveReferrerId } from "../attribution-server";

const zoe = { hiddenUntilProfileApproved: true, id: "zoe-id", isActive: true, name: "Zoe", tripperSlug: "zoe" };
/** Answers like the database: a row only when it matches the flag asked for. */
const stored = (hidden: boolean) =>
  findUnique.mockImplementation(async ({ where }) =>
    (where.hiddenUntilProfileApproved ?? hidden) === hidden ? { ...zoe, hiddenUntilProfileApproved: hidden } : null,
  );

beforeEach(() => {
  findUnique.mockReset();
});

describe("a Tripper whose first profile is not published yet", () => {
  it("is not named or preselected at sign-up, nor credited for it", async () => {
    stored(true);
    expect(await resolveFirstTripper()).toBeNull();
    expect(await resolveReferrerId("zoe")).toBeNull();
  });

  it("is, once it is published", async () => {
    stored(false);
    expect(await resolveFirstTripper()).toMatchObject({ id: "zoe-id", name: "Zoe" });
    expect(await resolveReferrerId("zoe")).toBe("zoe-id");
  });
});
