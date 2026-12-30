"use client";

import { useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { StatusIndicatorBadge } from "@/components/common/StatusIndicatorBadge";
import type { ProfileSaveState } from "@/hooks/useTripperProfileDraft";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStatus } from "@/types/tripper";

interface ProfileEditorStatusBarProps {
  copy: TripperProfileEditorDict["status"];
  hasUnsubmittedChanges: boolean;
  locale: string;
  onSave: () => void;
  saveState: ProfileSaveState;
  savedAt: Date | null;
  /** Used instead of "Saved" when someone else saved last; has `{{time}}`. */
  savedByOther?: string;
  status: TripperProfileStatus;
}

const noSubscription = () => () => {};

/** Time alone for today; with the date for any other day. */
function formatSavedAt(savedAt: Date, locale: string): string {
  const isToday = savedAt.toDateString() === new Date().toDateString();
  return savedAt.toLocaleString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    ...(isToday ? {} : { day: "numeric", month: "short" }),
  });
}

/** Review status (draft / in review / changes requested / published) plus the save-draft action; always in view. */
export function ProfileEditorStatusBar({
  copy,
  hasUnsubmittedChanges,
  locale,
  onSave,
  saveState,
  savedAt,
  savedByOther,
  status,
}: ProfileEditorStatusBarProps) {
  const isSaving = saveState === "saving";
  // The server does not know the time zone, so the time waits for the browser.
  const isBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const saveLabel =
    saveState === "dirty"
      ? copy.unsaved
      : saveState === "saving"
        ? copy.saving
        : savedAt
          ? interpolateTemplate(savedByOther ?? copy.saved, { time: isBrowser ? formatSavedAt(savedAt, locale) : "…" })
          : copy.notSavedYet;

  return (
    <div
      className={cn(
        // Below the site header; it spans the page gutter so nothing shows beside it.
        "sticky top-16 z-30 -mx-4 flex flex-wrap items-center justify-between gap-x-4 border-y border-gray-200 bg-ground px-4 py-2",
        "sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8",
      )}
      data-component="ProfileEditorStatusBar"
    >
      <div className="flex flex-wrap items-center gap-3">
        <StatusIndicatorBadge family="tripper-profile" label={copy.labels[status]} status={status} />
        <p className="sr-only text-[13px] text-neutral-600 sm:not-sr-only">
          {status === "APPROVED" && hasUnsubmittedChanges ? copy.unapprovedChanges : copy.descriptions[status]}
        </p>
      </div>
      <div className={cn("flex flex-1 basis-52 items-center justify-end gap-4", "sm:flex-none sm:basis-auto")}>
        <p aria-live="polite" className="min-w-0 text-right text-xs text-neutral-500">
          {saveLabel}
        </p>
        <button
          aria-busy={isSaving || undefined}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-2 border-b border-primary text-[13px] text-primary transition-colors",
            "hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
          disabled={isSaving || saveState === "saved" || saveState === "clean"}
          onClick={onSave}
          type="button"
        >
          {isSaving ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : null}
          {isSaving ? copy.saving : copy.saveDraft}
        </button>
      </div>
    </div>
  );
}
