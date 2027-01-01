"use client";

import { useState } from "react";
import { ProfilePreviewFrame } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewFrame";
import { DialogDescription, DialogTitle, Modal } from "@/components/ui/Modal";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import type { TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileContent } from "@/types/tripperProfile";

interface ProfilePreviewModalProps {
  content: TripperProfileContent;
  copy: TripperProfileEditorDict["preview"];
  editorialStories: TripperProfileStoryOption[];
  locale: Locale;
  offeredTypes?: TripperProfileTravelerType[];
  onClose: () => void;
  stories: TripperProfileStoryOption[];
}

const DEVICES = ["desktop", "mobile"] as const;

/** The whole draft as a visitor will see it, at desktop or mobile width. */
export function ProfilePreviewModal({ copy, onClose, ...frame }: ProfilePreviewModalProps) {
  const [device, setDevice] = useState<(typeof DEVICES)[number]>("desktop");

  return (
    <Modal
      className="flex h-[92vh] w-[96vw] max-w-[1280px] flex-col p-4 sm:max-w-[1280px] sm:p-6"
      onOpenChange={(open) => (open ? undefined : onClose())}
      open
    >
      <div className={cn("flex flex-col gap-3 pb-4 pr-10", "sm:flex-row sm:items-center sm:justify-between")}>
        <div className="text-left">
          <DialogDescription className="text-xs text-neutral-500">{copy.subtitle}</DialogDescription>
          <DialogTitle className="font-barlow-condensed text-2xl font-bold leading-tight text-ink">
            {copy.title}
          </DialogTitle>
        </div>
        <div aria-label={copy.devices} className="hidden gap-2 md:flex" role="group">
          {DEVICES.map((option) => (
            <button
              aria-pressed={option === device}
              className={cn(
                "min-h-11 rounded-lg border px-4 text-sm transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                option === device
                  ? "border-primary bg-primary/5 font-medium text-primary"
                  : "border-gray-300 text-neutral-700 hover:border-primary",
              )}
              key={option}
              onClick={() => setDevice(option)}
              type="button"
            >
              {copy[option]}
            </button>
          ))}
        </div>
      </div>
      <ProfilePreviewFrame
        className={cn(
          "mx-auto min-h-0 w-full flex-1 rounded-xl border border-gray-200 bg-white",
          device === "mobile" && "max-w-[390px]",
        )}
        title={copy.subtitle}
        {...frame}
      />
    </Modal>
  );
}
