import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStatus } from "@/types/tripper";

interface ProfileReviewBannerProps {
  copy: TripperProfileEditorDict["review"];
  hasUnsubmittedChanges: boolean;
  isPublished: boolean;
  reviewNote: string | null;
  status: TripperProfileStatus;
}

/** The team's note, or a reminder that the latest changes are not in review or not published. */
export function ProfileReviewBanner({
  copy,
  hasUnsubmittedChanges,
  isPublished,
  reviewNote,
  status,
}: ProfileReviewBannerProps) {
  if (status === "CHANGES_REQUESTED" && reviewNote) {
    return (
      <section
        className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-ink"
        data-component="ProfileReviewBanner"
      >
        <h2 className="font-semibold">{copy.noteTitle}</h2>
        <p className="mt-2 whitespace-pre-line break-words">{reviewNote}</p>
        <p className="mt-2 text-neutral-600">{copy.noteFooter}</p>
      </section>
    );
  }
  const reminder = !hasUnsubmittedChanges
    ? null
    : status === "PENDING_REVIEW"
      ? copy.pendingChanges
      : isPublished
        ? copy.publishedChanges
        : null;
  if (!reminder) return null;
  return (
    <p
      className="rounded-xl bg-secondary/15 px-4 py-3 text-sm text-ink ring-1 ring-secondary/50"
      data-component="ProfileReviewBanner"
    >
      {reminder}
    </p>
  );
}
