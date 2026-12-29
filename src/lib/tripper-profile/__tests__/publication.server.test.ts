import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  notification: { create: vi.fn(), findFirst: vi.fn() },
  tripperProfile: { findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
  tripperProfileVersion: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/review-emails.server", () => ({ sendProfilePublishedEmail: sendEmail }));

import { announcePreparedProfile, publishProfile } from "../publication.server";
import { completeContent } from "./fixture";

const owner = { email: "ana@example.com", id: "owner_1", locale: "es", name: "Ana", roles: ["TRAVELER", "TRIPPER"] };
const stored = (roles = owner.roles, draft = completeContent()) =>
  db.tripperProfile.findUniqueOrThrow.mockResolvedValue({ draft, id: "profile_1", user: { ...owner, roles } });
const publish = (waitingVersionId: string | null = null, note = "") =>
  publishProfile({ adminId: "admin", note, revision: 5, userId: "owner_1", waitingVersionId });

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (run) => run(db));
  db.tripperProfile.updateMany.mockResolvedValue({ count: 1 });
  stored();
  db.tripperProfileVersion.findFirst.mockResolvedValue(null);
  db.tripperProfileVersion.create.mockResolvedValue({ id: "version_new" });
});

describe("publishProfile", () => {
  it("publishes the draft nobody submitted, and records which admin did", async () => {
    expect(await publish(null, "Nueva portada")).toEqual({ ok: true });
    expect(db.tripperProfile.updateMany.mock.calls[0][0].where).toEqual({ draftRevision: 5, userId: "owner_1" });
    expect(db.tripperProfileVersion.create.mock.calls[0][0].data).toEqual({
      content: completeContent(), decidedAt: expect.any(Date), decidedById: "admin", profileId: "profile_1",
      reviewNote: "Nueva portada", revision: 5, status: "APPROVED", submittedById: "admin",
    });
    expect(db.notification.create.mock.calls[0][0].data).toMatchObject({
      metadata: { profileVersionId: "version_new" }, type: "TRIPPER_PROFILE_APPROVED", userId: "owner_1",
    });
    expect(db.notification.create.mock.calls[0][0].data.body).toContain("Nueva portada");
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining(owner), { isUpdatedByRandomtrip: true, note: "Nueva portada" });
  });

  it("approves the submitted version as it is when nothing changed", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "v1", revision: 5 });
    expect(await publish("v1")).toEqual({ ok: true });
    expect(db.tripperProfileVersion.update).toHaveBeenCalledWith({
      data: { decidedAt: expect.any(Date), decidedById: "admin", reviewNote: null, status: "APPROVED" }, where: { id: "v1" },
    });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(sendEmail.mock.calls[0][1]).toEqual({ isUpdatedByRandomtrip: false, note: null });
  });

  it("keeps what the Tripper submitted when an admin corrected it, and publishes the correction", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "v1", revision: 4 });
    expect(await publish("v1")).toEqual({ ok: true });
    expect(db.tripperProfileVersion.update).toHaveBeenCalledWith({ data: { status: "REPLACED" }, where: { id: "v1" } });
    expect(db.tripperProfileVersion.create.mock.calls[0][0].data).toMatchObject({ revision: 5, status: "APPROVED" });
    expect(sendEmail.mock.calls[0][1].isUpdatedByRandomtrip).toBe(true);
  });

  it.each([
    ["the Tripper withdrew it", "v1", null],
    ["the Tripper submitted it meanwhile", null, { id: "v2", revision: 5 }],
    ["another version took its place", "v1", { id: "v2", revision: 5 }],
  ])("publishes nothing when %s", async (_why, seen, waiting) => {
    db.tripperProfileVersion.findFirst.mockResolvedValue(waiting);
    expect(await publish(seen)).toEqual({ ok: false, reason: "review_changed" });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(db.tripperProfileVersion.update).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("refuses a draft someone changed meanwhile, or with missing fields", async () => {
    db.tripperProfile.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await publish()).toEqual({ ok: false, reason: "conflict" });
    stored(owner.roles, { ...completeContent(), city: "" });
    expect(await publish()).toEqual({ issues: [{ code: "required", path: "city" }], ok: false, reason: "incomplete" });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
  });

  it("tells nothing yet to someone who is not a Tripper", async () => {
    stored(["TRAVELER"]);
    expect(await publish()).toEqual({ ok: true });
    expect(db.tripperProfileVersion.create).toHaveBeenCalled();
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("announcePreparedProfile", () => {
  const prepared = { id: "v1", profile: { user: owner }, reviewNote: "Hola", submittedById: "admin" };

  it("tells a new Tripper about the profile an admin published for them", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue(prepared);
    await announcePreparedProfile("owner_1");
    expect(db.tripperProfileVersion.findFirst.mock.calls[0][0].where).toEqual({ profile: { userId: "owner_1" }, status: "APPROVED" });
    expect(db.notification.create).toHaveBeenCalledOnce();
    expect(sendEmail).toHaveBeenCalledWith(owner, { isUpdatedByRandomtrip: true, note: "Hola" });
  });

  it.each([
    ["there is no published profile", null, null],
    ["they wrote and submitted it themselves", { ...prepared, submittedById: "owner_1" }, null],
    ["they already know, from a time they were a Tripper before", prepared, { id: "n1" }],
  ])("says nothing when %s", async (_why, version, notification) => {
    db.tripperProfileVersion.findFirst.mockResolvedValue(version);
    db.notification.findFirst.mockResolvedValue(notification);
    await announcePreparedProfile("owner_1");
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("never breaks the change of role", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.tripperProfileVersion.findFirst.mockRejectedValue(new Error("db down"));
    await expect(announcePreparedProfile("owner_1")).resolves.toBeUndefined();
  });
});
