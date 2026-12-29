import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStatus } from "@/types/tripper";

interface ProfileReviewBannerProps {
  copy: TripperProfileEditorDict["review"];
  hasUnsubmittedChanges: boolean;
  isPublished: boolean;
  isWithdrawing: boolean;
  onWithdraw: () => void;
  reviewNote: string | null;
  status: TripperProfileStatus;
}

/** Why the profile is locked and how to go on editing, the team's note, or a reminder of changes not published yet. */
export function ProfileReviewBanner({
  copy,
  hasUnsubmittedChanges,
  isPublished,
  isWithdrawing,
  onWithdraw,
  reviewNote,
  status,
}: ProfileReviewBannerProps) {
  if (status === "PENDING_REVIEW") {
    return (
      <section
        className="flex flex-col gap-4 rounded-2xl bg-secondary/15 p-5 text-sm text-ink ring-1 ring-secondary/50 sm:flex-row sm:items-center sm:justify-between"
        data-component="ProfileReviewBanner"
      >
        <div>
          <h2 className="font-semibold">{copy.lockedTitle}</h2>
          <p className="mt-1">{copy.lockedBody}</p>
        </div>
        <Button
          aria-busy={isWithdrawing || undefined}
          className="min-h-11 whitespace-nowrap sm:min-h-9"
          disabled={isWithdrawing}
          onClick={onWithdraw}
          size="sm"
          type="button"
          variant="secondary"
        >
          {isWithdrawing ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {copy.withdraw}
        </Button>
      </section>
    );
  }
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
  if (!hasUnsubmittedChanges || !isPublished) return null;
  return (
    <p
      className="rounded-xl bg-secondary/15 px-4 py-3 text-sm text-ink ring-1 ring-secondary/50"
      data-component="ProfileReviewBanner"
    >
      {copy.publishedChanges}
    </p>
  );
}
