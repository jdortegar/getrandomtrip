import type { ReactNode } from "react";
import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import { cn } from "@/lib/utils";

interface TripperProfileSectionHeadingProps {
  aside?: string;
  eyebrow: ReactNode;
  id?: string;
  title: string;
  /** For a title with its own size or case. */
  titleClassName?: string;
}

/** Eyebrow + editorial heading with an optional aside on the right, shared by the public profile sections. */
export function TripperProfileSectionHeading({
  aside,
  eyebrow,
  id,
  title,
  titleClassName,
}: TripperProfileSectionHeadingProps) {
  return (
    <header
      className={cn("mb-6 flex flex-col gap-4", "md:mb-8 md:flex-row md:items-end md:justify-between md:gap-8")}
      data-component="TripperProfileSectionHeading"
    >
      <div className="min-w-0">
        <TripperProfileEyebrow>{eyebrow}</TripperProfileEyebrow>
        <h2
          className={cn(
            "mt-3 break-words font-barlow-condensed text-[34px] font-bold leading-[1.05] tracking-[-0.01em] text-ink md:text-[42px]",
            titleClassName,
          )}
          id={id}
        >
          {title}
        </h2>
      </div>
      {aside ? (
        <p className={cn("whitespace-pre-line text-[15px] text-neutral-600", "md:max-w-[17rem] md:shrink-0 md:text-base")}>
          {aside}
        </p>
      ) : null}
    </header>
  );
}
