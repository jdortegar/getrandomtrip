"use client";

import type { RefObject } from "react";
import { X } from "lucide-react";
import { TripperProfileMediaPlayer } from "@/components/app/tripper-profile/TripperProfileMediaPlayer";
import { DialogClose, DialogDescription, DialogTitle, Modal } from "@/components/ui/Modal";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { getMediaEmbedUrl, getMediaFormat } from "@/lib/helpers/tripperPublicProfile";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileMediaItem } from "@/types/tripper";

interface TripperProfileMediaModalProps {
  copy: TripperPublicProfileDict["media"];
  item: TripperProfileMediaItem;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** Gets the focus back when the modal closes. */
  triggerRef: RefObject<HTMLButtonElement | null>;
}

/** Opens one social piece over the page; closing it unmounts the player, so the sound stops. */
export function TripperProfileMediaModal({ copy, item, onOpenChange, open, triggerRef }: TripperProfileMediaModalProps) {
  const format = getMediaFormat(item);
  const isWide = format === "landscape" || format === "upload";
  const provider = copy.providers[item.provider];
  const showOriginal = item.provider !== "upload" && getMediaEmbedUrl(item) !== null;

  return (
    <Modal
      className={cn("flex max-h-[94dvh] flex-col overflow-y-auto p-0", isWide ? "sm:max-w-[min(56rem,calc(100%-2rem))]" : "sm:max-w-md")}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        triggerRef.current?.focus();
      }}
      onOpenChange={onOpenChange}
      open={open}
      showCloseButton={false}
    >
      <div className="flex items-start justify-between gap-4 px-5 py-4" data-component="TripperProfileMediaModal">
        <div className="min-w-0">
          <DialogDescription className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{provider}</DialogDescription>
          <DialogTitle className="mt-1 font-barlow-condensed text-2xl font-bold leading-tight text-ink">
            {item.title.trim().replace(/\n/g, " ") || provider}
          </DialogTitle>
        </div>
        <DialogClose
          aria-label={copy.stop}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white hover:bg-primary/90",
            "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          )}
        >
          <X aria-hidden className="h-5 w-5" />
        </DialogClose>
      </div>
      <TripperProfileMediaPlayer copy={copy} item={item} />
      {showOriginal ? (
        <div className="px-5 py-4">
          <a
            className="w-fit border-b border-primary text-sm text-primary hover:text-primary/80"
            href={item.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            {interpolateTemplate(copy.original, { provider })}
          </a>
        </div>
      ) : null}
    </Modal>
  );
}
