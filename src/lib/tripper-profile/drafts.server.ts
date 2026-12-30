import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { seedProfileContent } from "@/lib/tripper-profile/content";
import { parseProfileContent, uploadsIn } from "@/lib/tripper-profile/validation";
import { isUniqueConflict } from "@/lib/tripper/slug.server";
import { mediaBlobExists } from "@/lib/upload/mediaStores";
import type { TripperProfileStatus } from "@/types/tripper";
import type {
  TripperProfileContent,
  TripperProfileDraftResponse,
  TripperProfileIssue,
} from "@/types/tripperProfile";

const SEED_SELECT = {
  availableTypes: true,
  bio: true,
  destinations: true,
  locale: true,
  location: true,
  name: true,
  nickname: true,
} satisfies Prisma.UserSelect;

/** The draft with its review state, or a first one built from the account; null if there is no such user. */
export async function getProfileDraft(userId: string): Promise<TripperProfileDraftResponse | null> {
  const profile = await prisma.tripperProfile.findUnique({
    select: {
      draft: true,
      draftRevision: true,
      draftUpdatedAt: true,
      draftUpdatedById: true,
      versions: {
        orderBy: { submittedAt: "desc" },
        select: { decidedAt: true, id: true, reviewNote: true, revision: true, status: true },
        where: { status: { not: "REPLACED" } },
      },
    },
    where: { userId },
  });

  if (!profile) {
    const user = await prisma.user.findUnique({ select: SEED_SELECT, where: { id: userId } });
    if (!user) return null;
    return {
      content: seedProfileContent(user),
      hasUnsubmittedChanges: false,
      publishedAt: null,
      reviewNote: null,
      revision: 0,
      savedAt: null,
      savedBy: null,
      status: "DRAFT",
      waitingVersionId: null,
    };
  }

  const latest = profile.versions.at(0);
  const published = profile.versions.find((version) => version.status === "APPROVED");
  const status: TripperProfileStatus =
    latest && latest.status !== "REPLACED" ? latest.status : "DRAFT";
  return {
    content: profile.draft as unknown as TripperProfileContent,
    hasUnsubmittedChanges: !!latest && latest.revision < profile.draftRevision,
    publishedAt: published?.decidedAt?.toISOString() ?? null,
    reviewNote: status === "CHANGES_REQUESTED" ? (latest?.reviewNote ?? null) : null,
    revision: profile.draftRevision,
    savedAt: profile.draftUpdatedAt.toISOString(),
    savedBy: profile.draftUpdatedById === userId ? "owner" : "randomtrip",
    status,
    waitingVersionId: latest?.status === "PENDING_REVIEW" ? latest.id : null,
  };
}

export type SaveDraftResult =
  | { ok: true; revision: number; savedAt: string }
  | { issues: TripperProfileIssue[]; ok: false; reason: "invalid" }
  | { ok: false; reason: "conflict" | "in_review" | "not_found" };

class ProfileInReviewError extends Error {}

interface SaveDraftInput {
  /** Revision the editor started from; 0 when nothing was saved yet. */
  baseRevision: number;
  /** Admins can correct a profile that waits for review; its owner cannot. */
  canEditInReview: boolean;
  content: unknown;
  editorId: string;
  userId: string;
}

/** New photos and videos whose address looks right but that nobody uploaded. */
async function findMissingUploads(
  content: TripperProfileContent,
  storedDraft: TripperProfileContent | undefined,
): Promise<TripperProfileIssue[]> {
  const checked = new Set(storedDraft ? uploadsIn(storedDraft).map(({ url }) => url) : []);
  const added = uploadsIn(content).filter(({ url }) => !checked.has(url));
  const exist = await Promise.all(
    added.map(({ url }) => {
      const key = url.replace("/api/upload/", "");
      return mediaBlobExists(key, key.split("/")[1]);
    }),
  );
  return added.filter((_, i) => !exist[i]).map(({ path }) => ({ code: "invalid", path }));
}

/**
 * Saves the draft only if nobody saved a newer one meanwhile. The database
 * decides (a conditional update, and one row per user for the first save), so
 * two simultaneous saves cannot both win.
 */
export async function saveProfileDraft({
  baseRevision,
  canEditInReview,
  content,
  editorId,
  userId,
}: SaveDraftInput): Promise<SaveDraftResult> {
  const user = await prisma.user.findUnique({
    select: { tripperProfile: { select: { draft: true } } },
    where: { id: userId },
  });
  if (!user) return { ok: false, reason: "not_found" };

  const storedDraft = user.tripperProfile?.draft as unknown as TripperProfileContent | undefined;
  const parsed = parseProfileContent(content, userId);
  if (!parsed.ok) return { issues: parsed.issues, ok: false, reason: "invalid" };
  const issues = await findMissingUploads(parsed.content, storedDraft);
  if (issues.length > 0) return { issues, ok: false, reason: "invalid" };

  const savedAt = new Date();
  const draft = parsed.content as unknown as Prisma.InputJsonValue;
  const revision = baseRevision + 1;
  const saved = { ok: true, revision, savedAt: savedAt.toISOString() } as const;

  if (baseRevision === 0) {
    try {
      await prisma.tripperProfile.create({
        data: { draft, draftRevision: revision, draftUpdatedAt: savedAt, draftUpdatedById: editorId, userId },
      });
      return saved;
    } catch (error) {
      if (isUniqueConflict(error)) return { ok: false, reason: "conflict" };
      throw error;
    }
  }

  try {
    return await prisma.$transaction(async (tx): Promise<SaveDraftResult> => {
      const { count } = await tx.tripperProfile.updateMany({
        data: { draft, draftRevision: revision, draftUpdatedAt: savedAt, draftUpdatedById: editorId },
        where: { draftRevision: baseRevision, userId },
      });
      if (count === 0) return { ok: false, reason: "conflict" };
      // Checked after the write took the row: a submit happening now has either
      // finished, and is seen here, or waits for this save and gets a conflict.
      const waiting = canEditInReview
        ? null
        : await tx.tripperProfileVersion.findFirst({
            select: { id: true },
            where: { profile: { userId }, status: "PENDING_REVIEW" },
          });
      if (waiting) throw new ProfileInReviewError();
      return saved;
    });
  } catch (error) {
    if (error instanceof ProfileInReviewError) return { ok: false, reason: "in_review" };
    throw error;
  }
}
