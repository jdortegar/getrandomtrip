"use client";

import { useRef, useState } from "react";
import { Instagram, Music2, Play, Youtube } from "lucide-react";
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

const PROVIDER_ICON = { instagram: Instagram, tiktok: Music2, upload: Play, youtube: Youtube };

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
  const ProviderIcon = PROVIDER_ICON[item.provider];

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
  const fallback = (
    <span className="mb-6 flex flex-col items-center gap-3 text-primary" data-slot="poster-fallback">
      <ProviderIcon aria-hidden className="h-12 w-12" strokeWidth={1.25} />
      <span className="font-barlow-condensed text-2xl font-bold uppercase tracking-[0.05em]">{provider}</span>
    </span>
  );
  const overlayClass = cn(
    "group absolute inset-0 flex flex-col items-center justify-center",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-feature",
  );
  const boxClass = cn(
    "relative flex items-center gap-1.5 border px-4 py-2.5 text-sm text-white transition-colors",
    poster ? "border-white/80 bg-black/35 group-hover:bg-black/55" : "border-primary bg-primary group-hover:bg-primary/90",
  );

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-2xl bg-white/60 shadow-sm ring-1 ring-gray-200"
      data-component="TripperProfileMediaCard"
    >
      <p className="px-4 py-3 text-[9px] uppercase tracking-[0.13em] text-primary">
        {provider} / {String(index).padStart(2, "0")}
      </p>
      <div className={cn("relative h-[330px] lg:h-[340px]", poster ? "bg-ink" : "bg-secondary-100")} data-slot="poster">
        <button
          aria-haspopup="dialog"
          aria-label={`${copy.play}: ${title || provider}`}
          className={overlayClass}
          onClick={() => setIsOpen(true)}
          ref={triggerRef}
          type="button"
        >
          {poster ?? fallback}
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
