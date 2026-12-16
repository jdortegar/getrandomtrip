import { issueAccessInvite } from "@/lib/auth/accessInviteTokens";
import { prisma } from "@/lib/prisma";
import { deliverTripperInviteEmail } from "@/lib/tripper/proposal-invite.server";
import type { AdminProposalRow } from "@/types/tripper";

/** Admin side of Tripper proposals: the review queue, approval, rejection and invite resends. */

export async function listAdminProposals(): Promise<AdminProposalRow[]> {
  const rows = await prisma.tripperProposal.findMany({
    where: {
      OR: [{ status: "PENDING" }, { status: "APPROVED", inviteSentAt: null }],
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      status: true,
      createdAt: true,
      inviteSentAt: true,
      user: { select: { id: true, name: true, email: true } },
      proposer: { select: { id: true, name: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    status: row.status as "PENDING" | "APPROVED",
    createdAt: row.createdAt.toISOString(),
    user: row.user,
    proposer: row.proposer,
  }));
}

export type DecisionResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "not_found"
        | "already_decided"
        | "already_tripper"
        | "not_approved"
        | "email_failed";
    };

async function sendInvitation(
  proposalId: string,
  user: { email: string; locale: string | null },
): Promise<DecisionResult> {
  try {
    const token = await issueAccessInvite(user.email, "TRIPPER");
    await deliverTripperInviteEmail(
      user.email,
      token,
      user.locale === "en" ? "en" : "es",
    );
    await prisma.tripperProposal.update({
      where: { id: proposalId },
      data: { inviteSentAt: new Date() },
    });
    return { ok: true };
  } catch (error) {
    console.error("[tripper-proposals] invitation failed", error);
    return { ok: false, reason: "email_failed" };
  }
}

/**
 * Approval claims the proposal with a conditional write (PENDING -> APPROVED),
 * so of two simultaneous approvals exactly one wins and only the winner issues
 * the invitation. The role is NOT granted here: it arrives when the invitee
 * accepts the invitation (`grantAccessAndCleanup`). If sending fails the
 * proposal stays APPROVED with `inviteSentAt` null and shows up for a resend.
 */
export async function approveProposal(
  proposalId: string,
  adminId: string,
): Promise<DecisionResult> {
  const proposal = await prisma.tripperProposal.findUnique({
    where: { id: proposalId },
    select: { id: true, userId: true, status: true },
  });
  if (!proposal) return { ok: false, reason: "not_found" };
  if (proposal.status !== "PENDING") {
    return { ok: false, reason: "already_decided" };
  }

  const user = await prisma.user.findUnique({
    where: { id: proposal.userId },
    select: { email: true, locale: true, roles: true },
  });
  if (!user) return { ok: false, reason: "not_found" };
  if (user.roles.includes("TRIPPER") || user.roles.includes("ADMIN")) {
    return { ok: false, reason: "already_tripper" };
  }

  const claimed = await prisma.tripperProposal.updateMany({
    where: { id: proposalId, status: "PENDING" },
    data: { status: "APPROVED", decidedAt: new Date(), decidedById: adminId },
  });
  if (claimed.count === 0) return { ok: false, reason: "already_decided" };

  return sendInvitation(proposalId, user);
}

export async function rejectProposal(
  proposalId: string,
  adminId: string,
): Promise<DecisionResult> {
  const claimed = await prisma.tripperProposal.updateMany({
    where: { id: proposalId, status: "PENDING" },
    data: { status: "REJECTED", decidedAt: new Date(), decidedById: adminId },
  });
  if (claimed.count === 1) return { ok: true };

  const existing = await prisma.tripperProposal.findUnique({
    where: { id: proposalId },
    select: { id: true },
  });
  return { ok: false, reason: existing ? "already_decided" : "not_found" };
}

/** Sends the invitation again for an approved proposal; the previous token is invalidated. */
export async function resendProposalInvite(
  proposalId: string,
): Promise<DecisionResult> {
  const proposal = await prisma.tripperProposal.findUnique({
    where: { id: proposalId },
    select: { id: true, userId: true, status: true },
  });
  if (!proposal) return { ok: false, reason: "not_found" };
  if (proposal.status !== "APPROVED") return { ok: false, reason: "not_approved" };

  const user = await prisma.user.findUnique({
    where: { id: proposal.userId },
    select: { email: true, locale: true, roles: true },
  });
  if (!user) return { ok: false, reason: "not_found" };
  if (user.roles.includes("TRIPPER") || user.roles.includes("ADMIN")) {
    return { ok: false, reason: "already_tripper" };
  }
  return sendInvitation(proposalId, user);
}
