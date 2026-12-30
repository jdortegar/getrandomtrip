"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface ProfileFileButtonProps {
  accept: string;
  describedBy?: string;
  id: string;
  label: string;
  onSelect: (file: File) => Promise<void>;
  uploadingLabel: string;
  /** `link` reads as an underlined action inside a card. */
  variant?: "button" | "link";
}

/** A button that asks for one file and shows the upload, for places where the preview is apart. */
export function ProfileFileButton({
  accept,
  describedBy,
  id,
  label,
  onSelect,
  uploadingLabel,
  variant = "button",
}: ProfileFileButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function handleFile(file: File) {
    setIsUploading(true);
    try {
      await onSelect(file);
    } finally {
      setIsUploading(false);
    }
  }

  const buttonProps = {
    "aria-busy": isUploading || undefined,
    "aria-describedby": describedBy,
    disabled: isUploading,
    id: `${id}-button`,
    onClick: () => inputRef.current?.click(),
    type: "button" as const,
  };
  const text = (
    <>
      {isUploading ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : null}
      {isUploading ? uploadingLabel : label}
    </>
  );

  return (
    <div data-component="ProfileFileButton">
      {variant === "link" ? (
        <button
          {...buttonProps}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 text-left text-sm font-semibold text-primary underline decoration-primary/40 underline-offset-4",
            "hover:decoration-primary focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          )}
        >
          {text}
        </button>
      ) : (
        <Button {...buttonProps} size="sm" variant="secondary">
          {text}
        </Button>
      )}
      <input
        accept={accept}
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
