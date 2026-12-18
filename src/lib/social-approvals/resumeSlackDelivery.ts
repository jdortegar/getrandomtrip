import {
  lockSocialApproval,
  recordSocialMessage,
} from "@/lib/db/socialApprovals";
import { prisma } from "@/lib/prisma";
import { postSocialReview } from "./postSocialReview";
import { approvalConfig } from "./slackApproval";

const DELIVERY_ATTEMPTED = "SLACK_RECOVERY_ATTEMPTED";

/** Reserves at most one send. A crash or uncertain result must not allow a resend. */
export async function resumeTranslationSlackDelivery(jobId: string) {
  const config = approvalConfig();
  if (!config) return "disabled";
  const job = await prisma.socialRevisionJob.findUnique({
    where: { id: jobId },
    include: { source: true },
  });
  const source = job?.source;
  if (
    !job ||
    job.kind !== "TRANSLATE" ||
    job.status !== "MANUAL_RECOVERY" ||
    job.errorCode !== "GENERATION_OR_DELIVERY_UNCONFIRMED" ||
    !job.newReviewId ||
    source?.accountUsername !== "getrandomtrip.es" ||
    source.status !== "TRANSLATION_FAILED"
  )
    return "conflict";

  const draft = await prisma.socialApproval.findUnique({
    where: { id: job.newReviewId },
  });
  if (
    draft?.sourceId !== source.id ||
    draft.requestId !== `translated-${job.id}` ||
    draft.status !== "POSTING" ||
    draft.messageTs !== null
  )
    return "conflict";

  const claim = {
    id: job.id,
    kind: "TRANSLATE",
    status: "MANUAL_RECOVERY",
    newReviewId: draft.id,
    sourceId: source.id,
    leaseToken: null,
    leaseUntil: null,
  };
  const reserved = await prisma.socialRevisionJob.updateMany({
    where: { ...claim, errorCode: "GENERATION_OR_DELIVERY_UNCONFIRMED" },
    data: { errorCode: DELIVERY_ATTEMPTED },
  });
  if (!reserved.count) return "conflict";

  // Keep the existing source and review locks through the bounded Slack call.
  // Slack acceptance is external; if this transaction rolls back, keep the
  // durable reservation and require manual reconciliation, not another send.
  try {
    return await prisma.$transaction(
      async (tx) => {
        await lockSocialApproval(tx, `source:${source.id}`);
        await lockSocialApproval(tx, draft.reviewKey);
        const [currentSource, currentDraft] = await Promise.all([
          tx.socialSource.findUnique({ where: { id: source.id } }),
          tx.socialApproval.findUnique({ where: { id: draft.id } }),
        ]);
        if (
          currentSource?.status !== "TRANSLATION_FAILED" ||
          currentDraft?.status !== "POSTING" ||
          currentDraft.messageTs !== null
        )
          return "conflict";

        await postSocialReview(config, currentDraft, job.id, async (id, ts) => {
          if (!(await recordSocialMessage(id, ts, tx)).count)
            throw new Error("SLACK_RECOVERY_STALE_REVIEW");
        });
        const advanced = await tx.socialSource.updateMany({
          where: { id: source.id, status: "TRANSLATION_FAILED" },
          data: { status: "TRANSLATED" },
        });
        const finalized = await tx.socialRevisionJob.updateMany({
          where: { ...claim, errorCode: DELIVERY_ATTEMPTED },
          data: { status: "COMPLETE", errorCode: null },
        });
        if (!advanced.count || !finalized.count)
          throw new Error("SLACK_RECOVERY_STALE_JOB");
        return "delivered";
      },
      { maxWait: 5000, timeout: 15000 },
    );
  } catch {
    return "unconfirmed";
  }
}
