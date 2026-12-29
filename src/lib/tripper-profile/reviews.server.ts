import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { findMissingProfileFields } from "@/lib/tripper-profile/content";
import {
  sendProfileDecisionEmail,
  sendProfileSubmittedEmail,
} from "@/lib/tripper-profile/review-emails.server";
import type { TripperProfileContent, TripperProfileIssue } from "@/types/tripperProfile";

export type SubmitResult =
  | { ok: true }
  | { issues: TripperProfileIssue[]; ok: false; reason: "incomplete" }
  | { ok: false; reason: "conflict" };

/**
 * Stores a fixed copy of the saved draft for an admin to review. A version
 * still waiting is replaced: the admin always sees the latest one.
 */
export async function submitProfileForReview(
  userId: string,
  revision: number,
): Promise<SubmitResult> {
  type Outcome = SubmitResult | { ok: true; tripperName: string; versionId: string };
  const outcome = await prisma.$transaction(async (tx): Promise<Outcome> => {
    // Writes the same value to lock the row: saves and other submits of this
    // profile wait here until this one ends.
    const locked = await tx.tripperProfile.updateMany({
      data: { draftRevision: revision },
      where: { draftRevision: revision, userId },
    });
    if (locked.count === 0) return { ok: false, reason: "conflict" };

    const profile = await tx.tripperProfile.findUniqueOrThrow({
      select: { draft: true, id: true, user: { select: { name: true } } },
      where: { userId },
    });
    const issues = findMissingProfileFields(profile.draft as unknown as TripperProfileContent);
    if (issues.length > 0) return { issues, ok: false, reason: "incomplete" };

    const waiting = { profileId: profile.id, status: "PENDING_REVIEW" } as const;
    const alreadyWaiting = await tx.tripperProfileVersion.findFirst({
      select: { id: true },
      where: { ...waiting, revision },
    });
    if (alreadyWaiting) return { ok: true };

    await tx.tripperProfileVersion.updateMany({ data: { status: "REPLACED" }, where: waiting });
    const version = await tx.tripperProfileVersion.create({
      data: {
        content: profile.draft as Prisma.InputJsonValue,
        profileId: profile.id,
        revision,
        submittedById: userId,
      },
      select: { id: true },
    });
    return { ok: true, tripperName: profile.user.name, versionId: version.id };
  });

  if (!("versionId" in outcome)) return outcome;
  await sendProfileSubmittedEmail({
    tripperName: outcome.tripperName,
    versionId: outcome.versionId,
  });
  return { ok: true };
}

/** Does nothing when no version waits, for example because an admin just decided it. */
export async function withdrawProfileFromReview(userId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Takes the profile's row, so it cannot cross with a submit, a save or a publication.
    await tx.tripperProfile.updateMany({ data: { userId }, where: { userId } });
    await tx.tripperProfileVersion.updateMany({
      data: { status: "REPLACED" },
      where: { profile: { userId }, status: "PENDING_REVIEW" },
    });
  });
}

export type ProfileDecision = { approve: false; note: string } | { approve: true };

export type DecideResult = { ok: true } | { ok: false; reason: "not_found" | "not_waiting" };

const NOTIFICATIONS = {
  en: {
    approved: { body: "Travelers will see it when the new public page launches.", title: "Your profile was approved!" },
    changesRequested: { note: "Reviewer note", title: "Your profile needs some changes." },
  },
  es: {
    approved: { body: "Los viajeros lo verán cuando lancemos la nueva página pública.", title: "¡Tu perfil fue aprobado!" },
    changesRequested: { note: "Nota del revisor", title: "Tu perfil necesita algunos ajustes." },
  },
};

/**
 * Approves (and so publishes) a version, or asks for changes. Only a version
 * still waiting can be decided: if the Tripper submitted another one while the
 * admin was reading, this one was replaced and nothing happens.
 */
export async function decideProfileVersion(
  versionId: string,
  adminId: string,
  decision: ProfileDecision,
): Promise<DecideResult> {
  const { isDecided, owner } = await prisma.$transaction(async (tx) => {
    const { count } = await tx.tripperProfileVersion.updateMany({
      data: {
        decidedAt: new Date(),
        decidedById: adminId,
        reviewNote: decision.approve ? null : decision.note,
        status: decision.approve ? "APPROVED" : "CHANGES_REQUESTED",
      },
      where: { id: versionId, status: "PENDING_REVIEW" },
    });
    const version = await tx.tripperProfileVersion.findUnique({
      select: {
        profile: {
          select: {
            user: { select: { email: true, id: true, locale: true, name: true } },
          },
        },
      },
      where: { id: versionId },
    });
    const owner = version?.profile.user;
    if (count === 0 || !owner) return { isDecided: false, owner };

    const copy = NOTIFICATIONS[owner.locale === "en" ? "en" : "es"];
    await tx.notification.create({
      data: {
        audience: "TRIPPER",
        body: decision.approve
          ? copy.approved.body
          : `${copy.changesRequested.note}: ${decision.note}`,
        metadata: { profileVersionId: versionId },
        title: decision.approve ? copy.approved.title : copy.changesRequested.title,
        type: decision.approve ? "TRIPPER_PROFILE_APPROVED" : "TRIPPER_PROFILE_CHANGES_REQUESTED",
        userId: owner.id,
      },
    });
    return { isDecided: true, owner };
  });

  if (!owner) return { ok: false, reason: "not_found" };
  if (!isDecided) return { ok: false, reason: "not_waiting" };
  await sendProfileDecisionEmail(owner, decision);
  return { ok: true };
}

/**
 * The only version the public may see: the last one approved. Null for someone
 * who is not a Tripper, even if an admin already prepared their profile.
 */
export async function getPublishedProfile(userId: string): Promise<TripperProfileContent | null> {
  const version = await prisma.tripperProfileVersion.findFirst({
    orderBy: { decidedAt: "desc" },
    select: { content: true },
    where: {
      profile: { user: { id: userId, roles: { has: "TRIPPER" } } },
      status: "APPROVED",
    },
  });
  return version ? (version.content as unknown as TripperProfileContent) : null;
}
