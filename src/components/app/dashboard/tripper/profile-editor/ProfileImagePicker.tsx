"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import Img from "@/components/common/Img";
import { TRIPPER_PROFILE_IMAGE_MIME_TYPES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";

interface ProfileImagePickerProps {
  alt: string;
  /** Tailwind aspect class for the frame, e.g. "aspect-[4/5]". */
  aspectClassName: string;
  changeLabel: string;
  /** Part of the photo that stays visible. */
  focus?: { x: number; y: number };
  /** Opens the framing dialog; without it the photo cannot be clicked. */
  frameAction?: { label: string; onOpen: () => void };
  hint?: string;
  id: string;
  /** Resolves when the file is stored, to show progress until then. */
  onSelect: (file: File) => Promise<void>;
  uploadLabel: string;
  uploadingLabel: string;
  value: string;
}

/** Large image frame with a "change" overlay — portrait, cover, traveler-type and poster images. */
export function ProfileImagePicker({
  alt,
  aspectClassName,
  changeLabel,
  focus = { x: 50, y: 50 },
  frameAction,
  hint,
  id,
  onSelect,
  uploadLabel,
  uploadingLabel,
  value,
}: ProfileImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  function handleOpen() {
    inputRef.current?.click();
  }

  async function handleFile(file: File) {
    setIsUploading(true);
    try {
      await onSelect(file);
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2" data-component="ProfileImagePicker">
      <div className={cn("relative overflow-hidden rounded-xl bg-gray-100", aspectClassName)}>
        {value ? (
          <>
            <Img
              alt={alt}
              className="absolute inset-0 h-full w-full object-cover"
              sizes="(min-width: 1024px) 400px, 100vw"
              src={value}
              style={framingStyle(focus)}
              unoptimized={isLocalUrl(value)}
            />
            {frameAction ? (
              <button
                aria-label={frameAction.label}
                className={cn(
                  "absolute inset-0 cursor-pointer rounded-xl",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                )}
                onClick={frameAction.onOpen}
                type="button"
              />
            ) : null}
            <button
              aria-busy={isUploading || undefined}
              aria-describedby={hint ? `${id}-hint` : undefined}
              className={cn(
                "absolute inset-x-2.5 bottom-2.5 min-h-11 rounded-md bg-white/90 px-3 py-2 text-xs text-primary shadow-sm backdrop-blur transition-colors",
                "hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              )}
              disabled={isUploading}
              id={`${id}-button`}
              onClick={handleOpen}
              type="button"
            >
              {isUploading ? (
                <Loader2 aria-hidden className="mr-2 inline h-4 w-4 animate-spin" />
              ) : null}
              {isUploading ? uploadingLabel : changeLabel}
            </button>
          </>
        ) : (
          <button
            aria-busy={isUploading || undefined}
            aria-describedby={hint ? `${id}-hint` : undefined}
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 text-sm text-neutral-500 transition-colors",
              "hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            )}
            disabled={isUploading}
            id={`${id}-button`}
            onClick={handleOpen}
            type="button"
          >
            {isUploading ? (
              <Loader2 aria-hidden className="h-6 w-6 animate-spin" />
            ) : (
              <ImagePlus aria-hidden className="h-6 w-6" />
            )}
            {isUploading ? uploadingLabel : uploadLabel}
          </button>
        )}
      </div>
      {hint ? (
        <p className="text-xs text-neutral-500" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      <input
        accept={TRIPPER_PROFILE_IMAGE_MIME_TYPES}
        className="sr-only"
        id={id}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void handleFile(file);
        }}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
    </div>
  );
}
