import type { CSSProperties } from "react";
import type { TripperProfileFramedImage } from "@/types/tripperProfile";

/** Shows the part of a photo the Tripper chose when it is cropped to fit. */
export function framingStyle({ x, y }: Pick<TripperProfileFramedImage, "x" | "y">): CSSProperties {
  return { objectPosition: `${x}% ${y}%` };
}

/** A file still in the browser, which the image optimizer cannot read. */
export function isLocalUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}
