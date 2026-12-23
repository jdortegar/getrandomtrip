import Link from "next/link";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfilePlace } from "@/types/tripper";

interface TripperProfilePlaceStoryLinkProps {
  copy: TripperPublicProfileDict["atlas"];
  href: string;
  place: TripperProfilePlace;
}

/** Link from a place in the atlas to the story written about it. */
export function TripperProfilePlaceStoryLink({ copy, href, place }: TripperProfilePlaceStoryLinkProps) {
  return (
    <Link
      aria-label={`${copy.story}: ${place.city ?? copy.wholeCountry}`}
      className="mt-1 inline-flex min-h-6 items-center text-xs font-semibold text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      href={href}
    >
      {copy.story}
    </Link>
  );
}
