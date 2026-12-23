"use client";

import { Maximize2 } from "lucide-react";
import { ProfilePreviewFrame } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewFrame";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileStepId, TripperProfileStoryOption } from "@/types/tripper";
import type { TripperProfileContent } from "@/types/tripperProfile";

interface ProfilePreviewPanelProps {
  content: TripperProfileContent;
  copy: TripperProfileEditorDict["preview"];
  editorialStories: TripperProfileStoryOption[];
  locale: Locale;
  onExpand: () => void;
  slug: string;
  step: TripperProfileStepId;
  stories: TripperProfileStoryOption[];
}

/** The desktop page (1200 px) reduced to the 280 px column. */
const PAGE_WIDTH = 1200;
const PANEL_WIDTH = 280;
const PANEL_HEIGHT = 380;
const SCALE = PANEL_WIDTH / PAGE_WIDTH;

/** Small live preview beside the form; it follows the step being edited. */
export function ProfilePreviewPanel({ copy, onExpand, slug, step, ...frame }: ProfilePreviewPanelProps) {
  return (
    <section aria-label={copy.heading} className="flex flex-col gap-3" data-component="ProfilePreviewPanel">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{copy.heading}</h2>
        <button
          className="flex min-h-11 items-center gap-1.5 text-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={onExpand}
          type="button"
        >
          <Maximize2 aria-hidden className="h-4 w-4" />
          {copy.expand}
        </button>
      </div>
      <div
        className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200"
        style={{ width: PANEL_WIDTH }}
      >
        <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2 text-[11px] text-neutral-500">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-gray-300" />
          <span className="min-w-0 truncate">/trippers/{slug || "…"}</span>
          <span className="ml-auto shrink-0 font-medium uppercase">{copy.badge}</span>
        </div>
        {/* Only a picture here: the full preview is the one to use with keyboard or mouse. */}
        <div className="pointer-events-none overflow-hidden" inert style={{ height: PANEL_HEIGHT }}>
          <ProfilePreviewFrame
            className="origin-top-left border-0 bg-ground"
            step={step}
            style={{ height: PANEL_HEIGHT / SCALE, transform: `scale(${SCALE})`, width: PAGE_WIDTH }}
            title={copy.subtitle}
            {...frame}
          />
        </div>
      </div>
    </section>
  );
}
