"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { TripperProfileMediaModal } from "@/components/app/tripper-profile/TripperProfileMediaModal";
import Img from "@/components/common/Img";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileMediaItem } from "@/types/tripper";

interface TripperProfileMediaCardProps {
  copy: TripperPublicProfileDict["media"];
  /** 1-based position shown in the card header ("YOUTUBE / 01"). */
  index: number;
  item: TripperProfileMediaItem;
}

function isLocalUrl(url: string) {
  return url.startsWith("blob:") || url.startsWith("data:");
}

/**
 * One social/video piece: a poster that opens it in a modal. Nothing is
 * requested from the provider until then. External pieces keep a link to the
 * original.
 */
export function TripperProfileMediaCard({ copy, index, item }: TripperProfileMediaCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const provider = copy.providers[item.provider];
  const isExternal = item.provider !== "upload";
  const title = item.title.trim();

  const poster = item.posterUrl ? (
    <Img
      alt=""
      className="absolute inset-0 h-full w-full object-cover"
      sizes="(min-width: 1024px) 33vw, 85vw"
      src={item.posterUrl}
      unoptimized={isLocalUrl(item.posterUrl)}
    />
  ) : item.provider === "upload" && item.url ? (
    <video aria-hidden className="absolute inset-0 h-full w-full object-cover" muted playsInline preload="metadata" src={item.url} tabIndex={-1} />
  ) : null;
  const overlayClass = cn(
    "group absolute inset-0 flex items-center justify-center",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-feature",
  );
  const boxClass = cn(
    "relative flex items-center gap-1.5 border border-white/80 bg-black/35 px-4 py-2.5 text-sm text-white transition-colors",
    "group-hover:bg-black/55",
  );

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-2xl bg-white/60 shadow-sm ring-1 ring-gray-200"
      data-component="TripperProfileMediaCard"
    >
      <p className="px-4 py-3 text-[9px] uppercase tracking-[0.13em] text-primary">
        {provider} / {String(index).padStart(2, "0")}
      </p>
      <div className="relative h-[330px] bg-ink lg:h-[340px]">
        <button
          aria-haspopup="dialog"
          aria-label={`${copy.play}: ${title || provider}`}
          className={overlayClass}
          onClick={() => setIsOpen(true)}
          ref={triggerRef}
          type="button"
        >
          {poster}
          <span className={boxClass}>
            {copy.play}
            <Play aria-hidden className="h-3.5 w-3.5 fill-current" />
          </span>
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4">
        {title ? (
          <h3 className="font-barlow-condensed text-[30px] font-bold leading-[1.08] tracking-[-0.025em] text-ink md:text-[31px]">{title.replace(/\n/g, " ")}</h3>
        ) : null}
        {isExternal ? (
          <a
            className="mt-auto flex w-fit min-h-6 items-center gap-1 border-b border-primary text-[13px] text-primary hover:text-primary/80"
            href={item.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            {interpolateTemplate(copy.original, { provider })}
          </a>
        ) : null}
      </div>
      <TripperProfileMediaModal copy={copy} item={item} onOpenChange={setIsOpen} open={isOpen} triggerRef={triggerRef} />
    </article>
  );
}
