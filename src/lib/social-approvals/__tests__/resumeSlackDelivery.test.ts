// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { resumeTranslationSlackDelivery } from "../resumeSlackDelivery";

const m = vi.hoisted(() => {
  const tx = {
    socialSource: { findUnique: vi.fn(), updateMany: vi.fn() },
    socialApproval: { findUnique: vi.fn() },
    socialRevisionJob: { updateMany: vi.fn() },
  };
  return {
    tx,
    findJob: vi.fn(),
    reserve: vi.fn(),
    post: vi.fn(),
    record: vi.fn(),
    lock: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: m.transaction,
    socialRevisionJob: { findUnique: m.findJob, updateMany: m.reserve },
    socialApproval: { findUnique: m.tx.socialApproval.findUnique },
  },
}));
vi.mock("@/lib/db/socialApprovals", () => ({
  lockSocialApproval: m.lock,
  recordSocialMessage: m.record,
}));
vi.mock("../postSocialReview", () => ({ postSocialReview: m.post }));
vi.mock("../slackApproval", () => ({
  approvalConfig: () => ({ channel: "reviews" }),
}));

const source = {
  id: "source",
  status: "TRANSLATION_FAILED",
  accountUsername: "getrandomtrip.es",
};
const draft = {
  id: "draft",
  sourceId: source.id,
  reviewKey: "instagram-example",
  requestId: "translated-job",
  status: "POSTING",
  messageTs: null,
  caption: "Saved English draft",
  imageUrls: ["https://example.com/draft.jpg"],
};
beforeEach(() => {
  vi.resetAllMocks();
  m.findJob.mockResolvedValue({
    id: "job",
    kind: "TRANSLATE",
    status: "MANUAL_RECOVERY",
    errorCode: "GENERATION_OR_DELIVERY_UNCONFIRMED",
    newReviewId: draft.id,
    source,
  });
  m.tx.socialApproval.findUnique.mockResolvedValue(draft);
  m.tx.socialSource.findUnique.mockResolvedValue(source);
  m.tx.socialSource.updateMany.mockResolvedValue({ count: 1 });
  m.tx.socialRevisionJob.updateMany.mockResolvedValue({ count: 1 });
  m.record.mockResolvedValue({ count: 1 });
  m.reserve.mockResolvedValue({ count: 0 });
  m.reserve.mockResolvedValueOnce({ count: 1 });
  m.transaction.mockImplementation((work) => work(m.tx));
  m.post.mockImplementation(async (_config, row, _jobId, record) => {
    await record(row.id, "1797278412.510029");
    return "1797278412.510029";
  });
});

it("reserves a single delivery, sends the original draft and finalizes only the linked records", async () => {
  const results = await Promise.all([
    resumeTranslationSlackDelivery("job"),
    resumeTranslationSlackDelivery("job"),
  ]);
  expect(results.sort()).toEqual(["conflict", "delivered"]);
  expect(m.reserve).toHaveBeenCalledWith({
    where: {
      id: "job",
      kind: "TRANSLATE",
      status: "MANUAL_RECOVERY",
      newReviewId: draft.id,
      sourceId: source.id,
      leaseToken: null,
      leaseUntil: null,
      errorCode: "GENERATION_OR_DELIVERY_UNCONFIRMED",
    },
    data: { errorCode: "SLACK_RECOVERY_ATTEMPTED" },
  });
  expect(m.post).toHaveBeenCalledExactlyOnceWith(
    { channel: "reviews" },
    draft,
    "job",
    expect.any(Function),
  );
  expect(m.record).toHaveBeenCalledWith(draft.id, "1797278412.510029", m.tx);
  expect(m.tx.socialSource.updateMany).toHaveBeenCalledWith({
    where: { id: source.id, status: "TRANSLATION_FAILED" },
    data: { status: "TRANSLATED" },
  });
  expect(m.tx.socialRevisionJob.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ data: { status: "COMPLETE", errorCode: null } }),
  );
});

it("keeps an uncertain Slack attempt reserved and does not finalize or resend", async () => {
  m.post.mockRejectedValueOnce(new Error("Slack response lost"));
  expect(await resumeTranslationSlackDelivery("job")).toBe("unconfirmed");
  expect(await resumeTranslationSlackDelivery("job")).toBe("conflict");
  expect(m.post).toHaveBeenCalledTimes(1);
  expect(m.tx.socialRevisionJob.updateMany).not.toHaveBeenCalled();
  expect(m.tx.socialSource.updateMany).not.toHaveBeenCalled();
});

it("does not reserve a draft already recorded in Slack", async () => {
  m.tx.socialApproval.findUnique.mockResolvedValue({
    ...draft,
    messageTs: "1797278412.510029",
  });
  expect(await resumeTranslationSlackDelivery("job")).toBe("conflict");
  expect(m.reserve).not.toHaveBeenCalled();
  expect(m.post).not.toHaveBeenCalled();
});

it("does not finalize or resend if the draft receipt cannot be recorded", async () => {
  m.record.mockResolvedValueOnce({ count: 0 });
  expect(await resumeTranslationSlackDelivery("job")).toBe("unconfirmed");
  expect(await resumeTranslationSlackDelivery("job")).toBe("conflict");
  expect(m.post).toHaveBeenCalledTimes(1);
  expect(m.tx.socialRevisionJob.updateMany).not.toHaveBeenCalled();
  expect(m.tx.socialSource.updateMany).not.toHaveBeenCalled();
});
