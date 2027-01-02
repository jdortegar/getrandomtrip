import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  notification: { create: vi.fn(), findFirst: vi.fn() },
  tripperProfile: { findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
  tripperProfileVersion: { create: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  user: { updateMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/review-emails.server", () => ({ sendProfilePublishedEmail: sendEmail }));
const refreshPublicContent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/cache/publicContent", () => ({ refreshPublicContent }));

import { announcePreparedProfile, publishProfile } from "../publication.server";
import { completeContent } from "./fixture";

const owner = { email: "ana@example.com", id: "owner_1", locale: "es", name: "Ana", roles: ["TRAVELER", "TRIPPER"] };
const stored = (roles = owner.roles, draft = completeContent(), draftUpdatedById = "admin") =>
  db.tripperProfile.findUniqueOrThrow.mockResolvedValue({ draft, draftUpdatedById, id: "profile_1", user: { ...owner, roles } });
const publish = (waitingVersionId: string | null = null, note = "") =>
  publishProfile({ adminId: "admin", note, revision: 5, userId: "owner_1", waitingVersionId });

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (run) => run(db));
  db.tripperProfile.updateMany.mockResolvedValue({ count: 1 });
  stored();
  db.tripperProfileVersion.updateMany.mockResolvedValue({ count: 1 });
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

  it("gives a prepared account its public page with the first publication", async () => {
    await publish();
    expect(db.user.updateMany).toHaveBeenCalledWith({
      data: { hiddenUntilProfileApproved: false },
      where: { hiddenUntilProfileApproved: true, id: "owner_1" },
    });
  });

  it("refreshes the public pages once the publication is committed, even if the email fails", async () => {
    db.$transaction.mockImplementation(async (run) => {
      const outcome = await run(db);
      expect(refreshPublicContent).not.toHaveBeenCalled();
      return outcome;
    });
    sendEmail.mockRejectedValue(new Error("email down"));
    await expect(publish()).rejects.toThrow("email down");
    expect(refreshPublicContent).toHaveBeenCalledOnce();
  });

  it("does not refresh the public pages when nothing was published", async () => {
    db.tripperProfile.updateMany.mockResolvedValue({ count: 0 });
    await publish();
    expect(refreshPublicContent).not.toHaveBeenCalled();
  });

  it("approves the submitted version as it is when nothing changed", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "v1", revision: 5 });
    expect(await publish("v1")).toEqual({ ok: true });
    expect(db.tripperProfileVersion.updateMany).toHaveBeenCalledWith({
      data: { decidedAt: expect.any(Date), decidedById: "admin", reviewNote: null, status: "APPROVED" },
      where: { id: "v1", status: "PENDING_REVIEW" },
    });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(sendEmail.mock.calls[0][1]).toEqual({ isUpdatedByRandomtrip: false, note: null });
  });

  it("keeps what the Tripper submitted when an admin corrected it, and publishes the correction", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "v1", revision: 4 });
    expect(await publish("v1")).toEqual({ ok: true });
    expect(db.tripperProfileVersion.updateMany).toHaveBeenCalledWith({
      data: { status: "REPLACED" }, where: { id: "v1", status: "PENDING_REVIEW" },
    });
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
    expect(db.user.updateMany).not.toHaveBeenCalled();
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(db.tripperProfileVersion.updateMany).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it.each([5, 4])("does nothing when another admin sends it back at the same moment (submitted at revision %i)", async (revision) => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "v1", revision });
    db.tripperProfileVersion.updateMany.mockResolvedValue({ count: 0 });
    expect(await publish("v1")).toEqual({ ok: false, reason: "review_changed" });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("does not publish the same draft twice", async () => {
    db.tripperProfileVersion.findFirst.mockImplementation(async ({ where }) => (where.status === "APPROVED" ? { id: "v1" } : null));
    expect(await publish()).toEqual({ ok: false, reason: "review_changed" });
    expect(db.tripperProfileVersion.findFirst.mock.calls[1][0].where).toEqual({ profileId: "profile_1", revision: 5, status: "APPROVED" });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
  });

  it("does not claim Randomtrip changed a draft the Tripper wrote", async () => {
    stored(owner.roles, completeContent(), "owner_1");
    await publish();
    expect(sendEmail.mock.calls[0][1].isUpdatedByRandomtrip).toBe(false);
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
    ["they already know, from a time they were a Tripper before", prepared, { id: "n1" }],
  ])("says nothing when %s", async (_why, version, notification) => {
    db.tripperProfileVersion.findFirst.mockResolvedValue(version);
    db.notification.findFirst.mockResolvedValue(notification);
    await announcePreparedProfile("owner_1");
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("also announces what they submitted, if it was published while they were not a Tripper", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ ...prepared, submittedById: "owner_1" });
    await announcePreparedProfile("owner_1");
    expect(sendEmail).toHaveBeenCalledWith(owner, { isUpdatedByRandomtrip: false, note: "Hola" });
  });

  it("never breaks the change of role", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.tripperProfileVersion.findFirst.mockRejectedValue(new Error("db down"));
    await expect(announcePreparedProfile("owner_1")).resolves.toBeUndefined();
  });
});
