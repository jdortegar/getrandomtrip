"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";

/** `waiting` and `upToDate`: this exact version is already in review or published. */
export type ProfileSubmitState = "first" | "published" | "upToDate" | "waiting";

interface ProfileEditorHeaderProps {
  /** Shown in place of the submit button. */
  actions?: ReactNode;
  copy: TripperProfileEditorDict["header"];
  onPreview: () => void;
  onSubmit: () => void;
  submitState: ProfileSubmitState;
}

/** Editorial page intro with the preview and submit (or admin) actions. */
export function ProfileEditorHeader({ actions, copy, onPreview, onSubmit, submitState }: ProfileEditorHeaderProps) {
  const submitLabel = {
    first: copy.submitCta,
    published: copy.submitChangesCta,
    upToDate: copy.submitChangesCta,
    waiting: copy.submittedCta,
  }[submitState];

  return (
    <header
      className={cn("flex flex-col gap-6", "md:flex-row md:items-end md:justify-between")}
      data-component="ProfileEditorHeader"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
        <h2 className="mt-3 font-barlow-condensed text-4xl font-bold uppercase leading-[0.95] text-ink sm:text-[44px]">
          {copy.title}
        </h2>
        <p className="mt-3 text-[15px] text-neutral-600">{copy.subtitle}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button className="text-sm" onClick={onPreview} size="md" type="button" variant="secondary">
          {copy.previewCta}
        </Button>
        {actions ?? (
          <Button
            className="text-sm"
            disabled={submitState === "waiting" || submitState === "upToDate"}
            onClick={onSubmit}
            size="md"
            type="button"
          >
            {submitLabel}
          </Button>
        )}
      </div>
    </header>
  );
}
