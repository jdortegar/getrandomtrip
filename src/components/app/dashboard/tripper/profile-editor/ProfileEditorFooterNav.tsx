"use client";

import { Button } from "@/components/ui/Button";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";

interface ProfileEditorFooterNavProps {
  /** On the last step, false when there is nothing new to submit. */
  canSubmit?: boolean;
  copy: TripperProfileEditorDict["footer"];
  /** Name of the next step; null on the last one. */
  nextStep: string | null;
  onNext: () => void;
  onPrevious: () => void;
  stepIndex: number;
  totalSteps: number;
}

/** Previous / "n of 6" / next-step CTA row below the active step. */
export function ProfileEditorFooterNav({
  canSubmit = true,
  copy,
  nextStep,
  onNext,
  onPrevious,
  stepIndex,
  totalSteps,
}: ProfileEditorFooterNavProps) {
  return (
    <div
      className={cn("flex flex-col-reverse gap-2 pt-2", "sm:flex-row sm:items-center sm:justify-between sm:gap-4")}
      data-component="ProfileEditorFooterNav"
    >
      <Button
        className="min-h-11 whitespace-nowrap text-ink"
        disabled={stepIndex === 0}
        onClick={onPrevious}
        type="button"
        variant="ghost"
      >
        {copy.previous}
      </Button>
      <span className="hidden text-xs text-neutral-500 sm:inline">
        {interpolateTemplate(copy.stepOf, {
          current: String(stepIndex + 1),
          total: String(totalSteps),
        })}
      </span>
      <Button
        className={"whitespace-nowrap text-sm"}
        disabled={!nextStep && !canSubmit}
        onClick={onNext}
        size="md"
        type="button"
      >
        {nextStep ? interpolateTemplate(copy.next, { step: nextStep }) : copy.review}
      </Button>
    </div>
  );
}
