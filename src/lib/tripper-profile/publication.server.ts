import type { Prisma } from "@prisma/client";
import { refreshPublicContent } from "@/lib/cache/publicContent";
import { prisma } from "@/lib/prisma";
import { findMissingProfileFields } from "@/lib/tripper-profile/content";
import { sendProfilePublishedEmail } from "@/lib/tripper-profile/review-emails.server";
import type { TripperProfileContent, TripperProfileIssue } from "@/types/tripperProfile";

const OWNER_SELECT = { email: true, id: true, locale: true, name: true, roles: true, tripperSlug: true } satisfies Prisma.UserSelect;

interface Publication {
  isUpdatedByRandomtrip: boolean;
  note: string | null;
}

const NOTIFICATIONS = {
  en: {
    approved: { body: "It is the version travelers see from now on.", title: "Your profile was approved!" },
    note: "Note from the team",
    updated: { body: "It is the version travelers see from now on. Check it and change anything you like.", title: "Randomtrip updated your profile." },
  },
  es: {
    approved: { body: "Es la versión que los viajeros ven desde ahora.", title: "¡Tu perfil fue aprobado!" },
    note: "Nota del equipo",
    updated: { body: "Es la versión que los viajeros ven desde ahora. Revísalo y cambia lo que quieras.", title: "Randomtrip actualizó tu perfil." },
  },
};

function publishedNotification(
  owner: { id: string; locale: string | null },
  versionId: string,
  { isUpdatedByRandomtrip, note }: Publication,
): Prisma.NotificationUncheckedCreateInput {
  const copy = NOTIFICATIONS[owner.locale === "en" ? "en" : "es"];
  const { body, title } = isUpdatedByRandomtrip ? copy.updated : copy.approved;
  return {
    audience: "TRIPPER",
    body: note ? `${body} ${copy.note}: ${note}` : body,
    metadata: { profileVersionId: versionId },
    title,
    type: "TRIPPER_PROFILE_APPROVED",
    userId: owner.id,
  };
}

export type PublishResult =
  | { ok: true }
  | { issues: TripperProfileIssue[]; ok: false; reason: "incomplete" }
  | { ok: false; reason: "conflict" | "review_changed" };

interface PublishInput {
  adminId: string;
  /** Optional message for the Tripper. */
  note: string;
  /** Draft revision on the admin's screen. */
  revision: number;
  userId: string;
  /** The version in review on the admin's screen; null when there was none. */
  waitingVersionId: string | null;
}

/**
 * Publishes the current draft, submitted or not. If the Tripper withdrew it or
 * submitted it while the admin was reading, nothing happens. For someone who
 * is not a Tripper it stays private, and they hear about it later
 * (`announcePreparedProfile`).
 */
export async function publishProfile({
  adminId,
  note,
  revision,
  userId,
  waitingVersionId,
}: PublishInput): Promise<PublishResult> {
  const outcome = await prisma.$transaction(async (tx) => {
    // Writes the same value to lock the row, like a submit does.
    const locked = await tx.tripperProfile.updateMany({
      data: { draftRevision: revision },
      where: { draftRevision: revision, userId },
    });
    if (locked.count === 0) return { ok: false, reason: "conflict" } as const;

    const profile = await tx.tripperProfile.findUniqueOrThrow({
      select: { draft: true, draftUpdatedById: true, id: true, user: { select: OWNER_SELECT } },
      where: { userId },
    });
    const waiting = await tx.tripperProfileVersion.findFirst({
      select: { id: true, revision: true },
      where: { profileId: profile.id, status: "PENDING_REVIEW" },
    });
    if ((waiting?.id ?? null) !== waitingVersionId) return { ok: false, reason: "review_changed" } as const;

    const issues = findMissingProfileFields(profile.draft as unknown as TripperProfileContent);
    if (issues.length > 0) return { issues, ok: false, reason: "incomplete" } as const;

    const decision = { decidedAt: new Date(), decidedById: adminId, reviewNote: note || null, status: "APPROVED" } as const;
    const isAsSubmitted = waiting?.revision === revision;
    if (waiting) {
      // A corrected submission stays in the history as the Tripper sent it.
      // Another admin can send it back meanwhile: that does not lock the profile row.
      const { count } = await tx.tripperProfileVersion.updateMany({
        data: isAsSubmitted ? decision : { status: "REPLACED" },
        where: { id: waiting.id, status: "PENDING_REVIEW" },
      });
      if (count === 0) return { ok: false, reason: "review_changed" } as const;
    } else {
      // Another admin published this same draft first.
      const published = await tx.tripperProfileVersion.findFirst({
        select: { id: true },
        where: { profileId: profile.id, revision, status: "APPROVED" },
      });
      if (published) return { ok: false, reason: "review_changed" } as const;
    }

    let versionId = waiting?.id ?? "";
    if (!isAsSubmitted) {
      const created = await tx.tripperProfileVersion.create({
        data: {
          ...decision,
          content: profile.draft as Prisma.InputJsonValue,
          profileId: profile.id,
          revision,
          submittedById: adminId,
        },
        select: { id: true },
      });
      versionId = created.id;
    }

    // An account an admin prepared gets its public page with this first publication.
    await tx.user.updateMany({
      data: { hiddenUntilProfileApproved: false },
      where: { hiddenUntilProfileApproved: true, id: userId },
    });

    const isUpdatedByRandomtrip = !isAsSubmitted && profile.draftUpdatedById !== userId;
    const publication: Publication = { isUpdatedByRandomtrip, note: note || null };
    const isTripper = profile.user.roles.includes("TRIPPER");
    if (isTripper) {
      await tx.notification.create({ data: publishedNotification(profile.user, versionId, publication) });
    }
    return { ok: true, owner: isTripper ? profile.user : null, publication } as const;
  });

  if (!outcome.ok) return outcome;
  refreshPublicContent();
  if (outcome.owner) await sendProfilePublishedEmail(outcome.owner, outcome.publication);
  return { ok: true };
}

/**
 * Call it when someone becomes a Tripper: a profile published before that
 * is public from now on, so this is when they hear about it. A failure is only
 * logged, because the role is already granted.
 */
export async function announcePreparedProfile(userId: string): Promise<void> {
  try {
    const version = await prisma.tripperProfileVersion.findFirst({
      orderBy: { decidedAt: "desc" },
      select: { id: true, profile: { select: { user: { select: OWNER_SELECT } } }, reviewNote: true, submittedById: true },
      where: { profile: { userId }, status: "APPROVED" },
    });
    if (!version) return;

    const known = await prisma.notification.findFirst({
      select: { id: true },
      where: { metadata: { equals: version.id, path: ["profileVersionId"] }, userId },
    });
    if (known) return;

    const { user } = version.profile;
    const publication: Publication = {
      isUpdatedByRandomtrip: version.submittedById !== userId,
      note: version.reviewNote,
    };
    await prisma.notification.create({ data: publishedNotification(user, version.id, publication) });
    await sendProfilePublishedEmail(user, publication);
  } catch (error) {
    console.error("[tripper-profile] could not announce a prepared profile:", userId, error);
  }
}
