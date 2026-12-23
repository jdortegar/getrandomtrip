import Link from "next/link";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileAtlasPlace } from "@/types/tripperProfile";

interface TripperProfilePlaceArticlesProps {
  copy: TripperPublicProfileDict["atlas"];
  place: TripperProfileAtlasPlace;
}

const LINK_CLASS = cn(
  "text-xs text-primary underline underline-offset-4 hover:text-primary/80",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
);

/** The articles about a place: a link when there is one, a list to open when there are more. */
export function TripperProfilePlaceArticles({ copy, place: { stories } }: TripperProfilePlaceArticlesProps) {
  if (stories.length === 0) return null;
  if (stories.length === 1) {
    return (
      <Link
        aria-label={`${copy.readArticle}: ${stories[0].title}`}
        className={cn(LINK_CLASS, "inline-flex min-h-8 shrink-0 items-center font-semibold")}
        data-component="TripperProfilePlaceArticles"
        href={stories[0].href}
      >
        {copy.readArticle}
      </Link>
    );
  }
  return (
    <details className="basis-full" data-component="TripperProfilePlaceArticles">
      <summary
        className={cn(
          LINK_CLASS,
          "flex min-h-8 w-fit cursor-pointer list-none items-center font-semibold",
          "[&::-webkit-details-marker]:hidden",
        )}
      >
        {interpolateTemplate(copy.articles, { count: String(stories.length) })}
      </summary>
      <ul className="divide-y divide-gray-200">
        {stories.map((story) => (
          <li key={story.id}>
            <Link className={cn(LINK_CLASS, "flex min-h-11 items-center py-2")} href={story.href}>
              {story.title}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
