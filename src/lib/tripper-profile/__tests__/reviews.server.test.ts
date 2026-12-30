import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const client = {
    $transaction: vi.fn(),
    notification: { create: vi.fn() },
    tripperProfile: { findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    tripperProfileVersion: { create: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  };
  return client;
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const emails = vi.hoisted(() => ({ sendProfileChangesRequestedEmail: vi.fn(), sendProfileSubmittedEmail: vi.fn() }));
vi.mock("@/lib/tripper-profile/review-emails.server", () => emails);

import { requestProfileChanges, getPublishedProfile, submitProfileForReview, withdrawProfileFromReview } from "../reviews.server";
import { completeContent } from "./fixture";

const owner = { email: "ana@example.com", id: "owner_1", locale: "es", name: "Ana" };

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (run) => run(db));
  db.tripperProfile.updateMany.mockResolvedValue({ count: 1 });
  db.tripperProfile.findUniqueOrThrow.mockResolvedValue({ draft: completeContent(), id: "profile_1", user: { name: "Ana" } });
  db.tripperProfileVersion.findFirst.mockResolvedValue(null);
  db.tripperProfileVersion.create.mockResolvedValue({ id: "version_2" });
  db.tripperProfileVersion.updateMany.mockResolvedValue({ count: 1 });
  db.tripperProfileVersion.findUnique.mockResolvedValue({ profile: { user: owner } });
});

describe("submitProfileForReview", () => {
  const submit = () => submitProfileForReview("owner_1", 5);

  it("stores a copy of the draft and tells the admins", async () => {
    expect(await submit()).toEqual({ ok: true });
    expect(db.tripperProfileVersion.create.mock.calls[0][0].data).toEqual({
      content: completeContent(), profileId: "profile_1", revision: 5, submittedById: "owner_1",
    });
    expect(emails.sendProfileSubmittedEmail).toHaveBeenCalledWith({ tripperName: "Ana", userId: "owner_1" });
  });

  it("replaces the version that was waiting, before adding the new one", async () => {
    await submit();
    expect(db.tripperProfileVersion.updateMany).toHaveBeenCalledWith({
      data: { status: "REPLACED" }, where: { profileId: "profile_1", status: "PENDING_REVIEW" },
    });
    expect(db.tripperProfileVersion.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      db.tripperProfileVersion.create.mock.invocationCallOrder[0],
    );
  });

  it("ignores a second click on the same revision", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "version_1" });
    expect(await submit()).toEqual({ ok: true });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
    expect(emails.sendProfileSubmittedEmail).not.toHaveBeenCalled();
  });

  it("refuses a draft with missing fields and keeps the waiting version", async () => {
    db.tripperProfile.findUniqueOrThrow.mockResolvedValue({
      draft: { ...completeContent(), archetype: null, city: "" }, id: "profile_1", user: { name: "Ana" },
    });
    expect(await submit()).toEqual({
      issues: [{ code: "required", path: "city" }, { code: "required", path: "archetype" }], ok: false, reason: "incomplete",
    });
    expect(db.tripperProfileVersion.updateMany).not.toHaveBeenCalled();
  });

  it("refuses a revision that is not the saved one", async () => {
    db.tripperProfile.updateMany.mockResolvedValue({ count: 0 });
    expect(await submit()).toEqual({ ok: false, reason: "conflict" });
    expect(db.tripperProfileVersion.create).not.toHaveBeenCalled();
  });
});

describe("withdrawProfileFromReview", () => {
  it("takes the waiting version out of the queue, after taking the profile's row", async () => {
    await withdrawProfileFromReview("owner_1");
    expect(db.tripperProfileVersion.updateMany).toHaveBeenCalledWith({
      data: { status: "REPLACED" }, where: { profile: { userId: "owner_1" }, status: "PENDING_REVIEW" },
    });
    expect(db.tripperProfile.updateMany.mock.calls[0][0].where).toEqual({ userId: "owner_1" });
    expect(db.tripperProfile.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      db.tripperProfileVersion.updateMany.mock.invocationCallOrder[0],
    );
  });
});

describe("requestProfileChanges", () => {
  it("records the comment, notifies the Tripper and sends the email", async () => {
    expect(await requestProfileChanges("version_1", "admin", "Otra foto")).toEqual({ ok: true });
    expect(db.tripperProfileVersion.updateMany).toHaveBeenCalledWith({
      data: { decidedAt: expect.any(Date), decidedById: "admin", reviewNote: "Otra foto", status: "CHANGES_REQUESTED" },
      where: { id: "version_1", status: "PENDING_REVIEW" },
    });
    const { data } = db.notification.create.mock.calls[0][0];
    expect(data).toMatchObject({
      audience: "TRIPPER", metadata: { profileVersionId: "version_1" }, type: "TRIPPER_PROFILE_CHANGES_REQUESTED", userId: "owner_1",
    });
    expect(data.body).toContain("Otra foto");
    expect(emails.sendProfileChangesRequestedEmail).toHaveBeenCalledWith(owner, "Otra foto");
  });

  it("does nothing when the version was already decided or replaced", async () => {
    db.tripperProfileVersion.updateMany.mockResolvedValue({ count: 0 });
    expect(await requestProfileChanges("version_1", "admin", "Otra foto")).toEqual({ ok: false, reason: "not_waiting" });
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(emails.sendProfileChangesRequestedEmail).not.toHaveBeenCalled();
  });

  it("says when the version does not exist", async () => {
    db.tripperProfileVersion.updateMany.mockResolvedValue({ count: 0 });
    db.tripperProfileVersion.findUnique.mockResolvedValue(null);
    expect(await requestProfileChanges("nope", "admin", "Otra foto")).toEqual({ ok: false, reason: "not_found" });
  });
});

describe("getPublishedProfile", () => {
  it("reads the last approved version, only for someone who is a Tripper", async () => {
    db.tripperProfileVersion.findFirst.mockResolvedValue({ content: completeContent() });
    expect(await getPublishedProfile("owner_1")).toEqual(completeContent());
    expect(db.tripperProfileVersion.findFirst.mock.calls[0][0]).toMatchObject({
      orderBy: { decidedAt: "desc" },
      where: { profile: { user: { id: "owner_1", roles: { has: "TRIPPER" } } }, status: "APPROVED" },
    });
  });
});
