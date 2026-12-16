import { prisma } from "@/lib/prisma";
import type { ReferredTraveler, ReferredTravelerState } from "@/types/tripper";
import type { TripperProposalStatus } from "@prisma/client";

export {
  approveProposal,
  listAdminProposals,
  rejectProposal,
  resendProposalInvite,
  type DecisionResult,
} from "./proposal-decisions.server";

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
