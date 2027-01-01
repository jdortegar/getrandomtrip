import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface TripperProfileEyebrowProps {
  children: ReactNode;
  className?: string;
}

/** The design system's eyebrow, shared by every section of the public profile. */
export function TripperProfileEyebrow({ children, className }: TripperProfileEyebrowProps) {
  return (
    <p
      className={cn("text-xs font-semibold uppercase tracking-[0.18em] text-primary", className)}
      data-component="TripperProfileEyebrow"
    >
      {children}
    </p>
  );
}
