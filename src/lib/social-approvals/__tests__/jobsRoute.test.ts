// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  updateMany: vi.fn(),
  findJob: vi.fn(),
  approvalUpdateMany: vi.fn(),
  sourceUpdateMany: vi.fn(),
  resumeSlack: vi.fn(),
}));
vi.mock("next-auth", () => ({
  getServerSession: async () => ({ user: { id: "admin" } }),
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/auth/roleAccess", () => ({ hasRoleAccess: () => true }));
vi.mock("@/lib/social-approvals/dispatchSocialWorker", () => ({
  dispatchSocialWorker: vi.fn(),
}));
vi.mock("@/lib/social-approvals/resumeSlackDelivery", () => ({
  resumeTranslationSlackDelivery: m.resumeSlack,
}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ roles: ["admin"] }) },
    socialRevisionJob: { updateMany: m.updateMany, findUnique: m.findJob },
    socialApproval: { updateMany: m.approvalUpdateMany },
    socialSource: { updateMany: m.sourceUpdateMany },
  },
}));
import { NextRequest } from "next/server";
import { POST } from "@/app/api/admin/social-approvals/jobs/route";
import { dispatchSocialWorker } from "@/lib/social-approvals/dispatchSocialWorker";
import { after } from "next/server";

const retry = () =>
  new NextRequest("https://app.test/api/admin/social-approvals/jobs", {
    method: "POST",
    headers: { origin: "https://app.test" },
    body: JSON.stringify({
      jobId: "job",
      confirmPossibleAdditionalCharge: true,
    }),
  });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SLACK_SOCIAL_PUBLISH_ENABLED", "true");
  m.updateMany.mockResolvedValue({ count: 1 });
});
afterEach(() => vi.unstubAllEnvs());

it("retries a publish that never reached media_publish, including timeouts", async () => {
  m.findJob.mockResolvedValue({ kind: "PUBLISH", reviewId: "review" });
  expect((await POST(retry())).status).toBe(200);
  expect(m.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        status: "MANUAL_RECOVERY",
        publishedMediaId: null,
        OR: [{ kind: { not: "PUBLISH" } }, { publishAttemptedAt: null }],
      }),
    }),
  );
  expect(m.approvalUpdateMany).toHaveBeenCalledWith({
    where: {
      id: "review",
      status: { in: ["PUBLISH_FAILED", "PUBLISHING"] },
    },
    data: { status: "PUBLISHING" },
  });
});
it("refuses to retry an unconfirmed or completed publish", async () => {
  m.updateMany.mockResolvedValue({ count: 0 });
  expect((await POST(retry())).status).toBe(409);
  expect(m.approvalUpdateMany).not.toHaveBeenCalled();
});

it("a retried translation puts its Spanish post back in the queue", async () => {
  vi.stubEnv("SLACK_SOCIAL_AI_ENABLED", "true");
  m.findJob.mockResolvedValue({
    kind: "TRANSLATE",
    reviewId: null,
    sourceId: "src",
  });
  expect((await POST(retry())).status).toBe(200);
  expect(m.sourceUpdateMany).toHaveBeenCalledWith({
    where: { id: "src", status: "TRANSLATION_FAILED" },
    data: { status: "TRANSLATION_QUEUED" },
  });
});

const develop = "https://develop--getrandomtrip-1.netlify.app";
function resumeRequest(origin = develop, confirmed = true) {
  return new NextRequest(`${develop}/api/admin/social-approvals/jobs`, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify({
      action: "resume_slack_delivery",
      jobId: "job",
      confirmNoExistingSlackReview: confirmed,
    }),
  });
}

function enableDevelop() {
  vi.stubEnv("RT_DEPLOY_ENV", "nonproduction");
  vi.stubEnv("NEXT_PUBLIC_RT_PUBLIC_ORIGIN", develop);
  vi.stubEnv("NEXT_PUBLIC_RT_SITE_NAME", "getrandomtrip-1");
}

it("resumes only the saved draft, even with the AI and publication workers off", async () => {
  enableDevelop();
  vi.stubEnv("SLACK_SOCIAL_AI_ENABLED", "false");
  vi.stubEnv("SLACK_SOCIAL_PUBLISH_ENABLED", "false");
  m.resumeSlack.mockResolvedValue("delivered");
  const result = await POST(resumeRequest());
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ delivered: true });
  expect(m.resumeSlack).toHaveBeenCalledWith("job");
  expect(m.updateMany).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
  expect(dispatchSocialWorker).not.toHaveBeenCalled();
});

it("refuses a Slack resume without the develop deployment and same-origin confirmation", async () => {
  vi.stubEnv("RT_DEPLOY_ENV", "production");
  expect((await POST(resumeRequest())).status).toBe(404);
  enableDevelop();
  expect((await POST(resumeRequest("https://example.org"))).status).toBe(403);
  expect((await POST(resumeRequest(develop, false))).status).toBe(400);
  expect(m.resumeSlack).not.toHaveBeenCalled();
});

it("never enables Slack resume on a deploy preview sharing the develop database", async () => {
  enableDevelop();
  vi.stubEnv(
    "NEXT_PUBLIC_RT_PUBLIC_ORIGIN",
    "https://deploy-preview-42--getrandomtrip-1.netlify.app",
  );
  expect((await POST(resumeRequest())).status).toBe(404);
  expect(m.resumeSlack).not.toHaveBeenCalled();
});
