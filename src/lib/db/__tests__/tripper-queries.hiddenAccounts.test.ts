import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  experience: { findMany: vi.fn() },
  user: { findMany: vi.fn(), findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { getActiveTripperSlugsAndNames, getAllTrippers, getTripperBySlug, getTripperJourneyContext } from "../tripper-queries";

beforeEach(() => {
  vi.resetAllMocks();
  db.user.findMany.mockResolvedValue([]);
  db.user.findUnique.mockResolvedValue(null);
});

describe("accounts an admin prepared, before their first published profile", () => {
  it.each([
    ["the listing", getAllTrippers],
    ["the sign-up picker", getActiveTripperSlugsAndNames],
    ["the public page", () => getTripperBySlug("ana")],
  ])("are left out of %s", async (_where, query) => {
    await query();
    expect(db.user.findMany.mock.calls[0][0].where.hiddenUntilProfileApproved).toBe(false);
  });

  it.each([
    ["the public page", getTripperBySlug],
    ["their landing", getTripperJourneyContext],
  ])("do not exist for %s", async (_where, query) => {
    db.user.findMany.mockResolvedValue([{ tripperSlug: "ana" }]);
    expect(await query("ana")).toEqual({ status: "not_found" });
    expect(db.user.findUnique.mock.calls[0][0].where.hiddenUntilProfileApproved).toBe(false);
  });
});
