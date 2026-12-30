"use client";

import { ProfilePreviewFrame } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewFrame";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStepId, TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileContent } from "@/types/tripperProfile";

interface ProfilePreviewPanelProps {
  content: TripperProfileContent;
  copy: TripperProfileEditorDict["preview"];
  editorialStories: TripperProfileStoryOption[];
  locale: Locale;
  offeredTypes?: TripperProfileTravelerType[];
  onExpand: () => void;
  slug: string;
  step: TripperProfileStepId;
  stepTitle: string;
  stories: TripperProfileStoryOption[];
}

/** The desktop page reduced to the column; 1280 px is where the site uses its full width. */
const PAGE_WIDTH = 1280;
const PANEL_WIDTH = 280;
const PANEL_HEIGHT = 380;
const SCALE = PANEL_WIDTH / PAGE_WIDTH;

const FOCUS_CLASS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

/** Small live preview beside the form; it follows the step being edited. */
export function ProfilePreviewPanel({ copy, onExpand, slug, step, stepTitle, ...frame }: ProfilePreviewPanelProps) {
  return (
    <section
      aria-label={copy.heading}
      className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-200"
      data-component="ProfilePreviewPanel"
      style={{ width: PANEL_WIDTH }}
    >
      <div className="flex min-h-11 items-center justify-between gap-2 px-4 text-[11px] uppercase">
        <h2 className="tracking-[0.16em] text-ink">{copy.heading}</h2>
        <span className="flex shrink-0 items-center gap-1.5 tracking-[0.04em] text-primary">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-secondary-500" />
          {copy.badge}
        </span>
      </div>
      <div className="flex min-h-8 items-center gap-1 border-y border-secondary-200 bg-secondary-100 px-3 text-[11px] text-neutral-600">
        <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-secondary-300" />
        <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-secondary-300" />
        <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-secondary-300" />
        <span className="ml-3 min-w-0 truncate">/trippers/{slug || "…"}</span>
      </div>
      <div className="relative overflow-hidden" style={{ height: PANEL_HEIGHT }}>
        {/* Only a picture here: the full preview is the one to use with keyboard or mouse. */}
        <div className="pointer-events-none" inert>
          <ProfilePreviewFrame
            className="origin-top-left border-0 bg-ground"
            step={step}
            style={{ height: PANEL_HEIGHT / SCALE, transform: `scale(${SCALE})`, width: PAGE_WIDTH }}
            title={copy.subtitle}
            {...frame}
          />
        </div>
        <button
          aria-label={copy.open}
          className={cn("absolute inset-0 cursor-zoom-in", FOCUS_CLASS)}
          onClick={onExpand}
          type="button"
        />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-secondary-200 pl-4 text-xs text-neutral-600">
        <span className="min-w-0 truncate">{stepTitle}</span>
        <button
          className={cn("min-h-11 shrink-0 px-4 text-[13px] text-primary hover:underline", FOCUS_CLASS)}
          onClick={onExpand}
          type="button"
        >
          {copy.expand}
        </button>
      </div>
    </section>
  );
}
