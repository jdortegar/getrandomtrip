import { issueAccessInvite } from "@/lib/auth/accessInviteTokens";
import { prisma } from "@/lib/prisma";
import { deliverTripperInviteEmail } from "@/lib/tripper/proposal-invite.server";
import type {
  AdminProposalRow,
  ReferredTraveler,
  ReferredTravelerState,
} from "@/types/tripper";
import type { TripperProposalStatus } from "@prisma/client";

interface TripperStanding {
  roles: string[];
  isActive: boolean;
  deactivatedAt: Date | null;
}

const TRIPPER_STANDING_SELECT = {
  roles: true,
  isActive: true,
  deactivatedAt: true,
} as const;

function isActiveTripper(user: TripperStanding | null | undefined): boolean {
  return (
    !!user &&
    user.roles.includes("TRIPPER") &&
    user.isActive &&
    user.deactivatedAt === null
  );
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * The user's referrer, but only while that referrer is still an active
 * Tripper. A deleted, deactivated, hidden or demoted referrer counts as no
 * referrer, so the user is upgraded like anyone else.
 */
export async function getActiveReferrerId(
  userId: string,
): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { referredByTripperId: true },
  });
  if (!user?.referredByTripperId) return null;

  const referrer = await prisma.user.findUnique({
    where: { id: user.referredByTripperId },
    select: TRIPPER_STANDING_SELECT,
  });
  return isActiveTripper(referrer) ? user.referredByTripperId : null;
}

export type DirectUpgradeCheck =
  | { allowed: true }
  | { allowed: false; reason: "referrer_required" };

/**
 * The agreed rule: only the user's referrer starts the upgrade. An admin may
 * add the Tripper role directly only when the user has no active referring
 * Tripper, or an approved proposal exists. Every admin path that can add the
 * role goes through this check.
 */
export async function checkDirectUpgrade(
  userId: string,
): Promise<DirectUpgradeCheck> {
  const referrerId = await getActiveReferrerId(userId);
  if (!referrerId) return { allowed: true };

  const approved = await prisma.tripperProposal.findMany({
    where: { userId, status: "APPROVED" },
    select: { id: true },
    take: 1,
  });
  return approved.length > 0
    ? { allowed: true }
    : { allowed: false, reason: "referrer_required" };
}

const STATE_BY_STATUS: Record<TripperProposalStatus, ReferredTravelerState> = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
};

export async function listReferredTravelers(
  tripperId: string,
): Promise<ReferredTraveler[]> {
  const travelers = await prisma.user.findMany({
    where: { referredByTripperId: tripperId },
    select: { id: true, name: true, roles: true },
    orderBy: { createdAt: "desc" },
  });
  if (travelers.length === 0) return [];

  const proposals = await prisma.tripperProposal.findMany({
    where: { userId: { in: travelers.map((t) => t.id) } },
    select: { userId: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const latest = new Map<string, TripperProposalStatus>();
  for (const proposal of proposals) {
    if (!latest.has(proposal.userId)) latest.set(proposal.userId, proposal.status);
  }

  const rows: ReferredTraveler[] = [];
  for (const traveler of travelers) {
    const status = latest.get(traveler.id);
    const isTripper = traveler.roles.includes("TRIPPER");
    // Someone who is a Tripper without a proposal got there another way.
    if (isTripper && status !== "APPROVED") continue;
    rows.push({
      id: traveler.id,
      name: traveler.name,
      state: status ? STATE_BY_STATUS[status] : "available",
    });
  }
  return rows;
}

export type ProposeResult =
  | { ok: true; proposal: { id: string; status: TripperProposalStatus } }
  | {
      ok: false;
      reason:
        | "not_tripper"
        | "not_referred"
        | "already_tripper"
        | "already_pending";
    };

/**
 * Both checks read the database, never the session: the caller must still be
 * an active Tripper and the target's `referredByTripperId` must be the
 * caller's own id. The one-pending-per-user rule is the database's partial
 * unique index; a lost race surfaces as P2002 and maps to `already_pending`.
 */
export async function proposeTraveler(input: {
  proposerId: string;
  userId: string;
}): Promise<ProposeResult> {
  const proposer = await prisma.user.findUnique({
    where: { id: input.proposerId },
    select: TRIPPER_STANDING_SELECT,
  });
  if (!isActiveTripper(proposer)) return { ok: false, reason: "not_tripper" };

  const target = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { roles: true, referredByTripperId: true },
  });
  if (!target || target.referredByTripperId !== input.proposerId) {
    return { ok: false, reason: "not_referred" };
  }
  if (target.roles.includes("TRIPPER") || target.roles.includes("ADMIN")) {
    return { ok: false, reason: "already_tripper" };
  }
  // The partial unique index only covers PENDING; an approved invite not yet accepted is still open.
  const openApproval = await prisma.tripperProposal.findFirst({
    where: { userId: input.userId, status: "APPROVED" },
    select: { id: true },
  });
  if (openApproval) return { ok: false, reason: "already_pending" };

  try {
    const proposal = await prisma.tripperProposal.create({
      data: { userId: input.userId, proposerId: input.proposerId },
      select: { id: true, status: true },
    });
    return { ok: true, proposal };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "already_pending" };
    throw error;
  }
}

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
