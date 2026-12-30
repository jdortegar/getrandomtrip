import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { TripperProfileStatus } from "@/types/tripper";

interface ProfileAdminNoticeProps {
  copy: TripperProfileReviewDict["notice"];
  isTripper: boolean;
  name: string;
  reviewNote: string | null;
  status: TripperProfileStatus;
}

/** What an admin should know before touching the profile: is it locked, did we ask for changes, is it private. */
export function ProfileAdminNotice({ copy, isTripper, name, reviewNote, status }: ProfileAdminNoticeProps) {
  const lines = [
    status === "PENDING_REVIEW" ? interpolateTemplate(copy.waiting, { name }) : null,
    status === "CHANGES_REQUESTED" && reviewNote ? interpolateTemplate(copy.changesRequested, { note: reviewNote }) : null,
    isTripper ? null : interpolateTemplate(copy.notTripper, { name }),
  ].filter((line) => line !== null);
  if (lines.length === 0) return null;
  return (
    <div
      className="flex flex-col gap-2 rounded-2xl bg-secondary/15 p-5 text-sm text-ink ring-1 ring-secondary/50"
      data-component="ProfileAdminNotice"
    >
      {lines.map((line) => (
        <p className="whitespace-pre-line break-words" key={line}>
          {line}
        </p>
      ))}
    </div>
  );
}
