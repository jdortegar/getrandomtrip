import { after, NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { prisma } from "@/lib/prisma";
import { dispatchSocialWorker } from "@/lib/social-approvals/dispatchSocialWorker";
import { resumeTranslationSlackDelivery } from "@/lib/social-approvals/resumeSlackDelivery";
import { slackRecoveryOrigin } from "@/lib/social-approvals/slackRecoveryOrigin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
async function authorized() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return false;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { roles: true },
  });
  return !!user && hasRoleAccess(user, "admin");
}
export async function GET() {
  if (!(await authorized()))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const jobs = await prisma.socialRevisionJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      kind: true,
      publishAttemptedAt: true,
      reviewId: true,
      sourceId: true,
      publishedMediaId: true,
      newReviewId: true,
      status: true,
      attempts: true,
      errorCode: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return NextResponse.json(
    { jobs },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(request: NextRequest) {
  if (
    !(await authorized()) ||
    request.headers.get("origin") !== request.nextUrl.origin
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    jobId?: string;
    confirmNoExistingSlackReview?: boolean;
    confirmPossibleAdditionalCharge?: boolean;
  } | null;
  if (body?.action === "resume_slack_delivery") {
    if (slackRecoveryOrigin() !== request.nextUrl.origin)
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (
      typeof body.jobId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(body.jobId) ||
      body.confirmNoExistingSlackReview !== true
    )
      return NextResponse.json({ error: "INVALID_RECOVERY" }, { status: 400 });
    try {
      const result = await resumeTranslationSlackDelivery(body.jobId);
      if (result === "delivered") return NextResponse.json({ delivered: true });
      if (result === "conflict")
        return NextResponse.json(
          { error: "RECOVERY_CONFLICT" },
          { status: 409 },
        );
      if (result === "disabled")
        return NextResponse.json({ error: "SLACK_DISABLED" }, { status: 503 });
    } catch {
      // A database error can leave the reservation or Slack delivery uncertain.
    }
    return NextResponse.json(
      { error: "DELIVERY_UNCONFIRMED" },
      { status: 502 },
    );
  }
  if (
    process.env.SLACK_SOCIAL_AI_ENABLED !== "true" &&
    process.env.SLACK_SOCIAL_PUBLISH_ENABLED !== "true"
  )
    return NextResponse.json(
      { error: "AI revisions and publishing disabled" },
      { status: 503 },
    );
  try {
    if (!body)
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    if (
      typeof body.jobId !== "string" ||
      body.jobId.length > 100 ||
      body.confirmPossibleAdditionalCharge !== true
    )
      return NextResponse.json(
        {
          error:
            "A job ID and explicit confirmation of possible additional AI charges are required",
        },
        { status: 400 },
      );
    const result = await prisma.socialRevisionJob.updateMany({
      where: {
        id: body.jobId,
        status: "MANUAL_RECOVERY",
        attempts: { lt: 2 },
        newReviewId: null,
        // A publish is retryable only if it never reached media_publish
        // (failures, timeouts or lost leases before that call).
        publishedMediaId: null,
        OR: [{ kind: { not: "PUBLISH" } }, { publishAttemptedAt: null }],
      },
      data: {
        status: "QUEUED",
        errorCode: null,
        leaseToken: null,
        leaseUntil: null,
      },
    });
    if (!result.count)
      return NextResponse.json(
        {
          error:
            "Job cannot be retried. Inspect ambiguous Slack delivery or create a manual replacement review.",
        },
        { status: 409 },
      );
    const job = await prisma.socialRevisionJob.findUnique({
      where: { id: body.jobId },
      select: { kind: true, reviewId: true, sourceId: true },
    });
    if (job?.kind === "TRANSLATE" && job.sourceId)
      await prisma.socialSource.updateMany({
        where: { id: job.sourceId, status: "TRANSLATION_FAILED" },
        data: { status: "TRANSLATION_QUEUED" },
      });
    if (job?.kind === "PUBLISH" && job.reviewId)
      await prisma.socialApproval.updateMany({
        // PUBLISHING when the lease expired mid-run.
        where: {
          id: job.reviewId,
          status: { in: ["PUBLISH_FAILED", "PUBLISHING"] },
        },
        data: { status: "PUBLISHING" },
      });
    after(async () => {
      try {
        await dispatchSocialWorker();
      } catch {
        console.error(
          "[social-approvals] retry dispatch failed; job stays queued for the next dispatch",
        );
      }
    });
    return NextResponse.json({ queued: true, testOnly: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
