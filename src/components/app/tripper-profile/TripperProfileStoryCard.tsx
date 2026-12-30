import Link from "next/link";
import Img from "@/components/common/Img";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileStoryOption } from "@/types/tripper";

interface TripperProfileStoryCardProps {
  copy: TripperPublicProfileDict["stories"];
  /** Byline when the story has no author of its own. */
  name: string;
  story: TripperProfileStoryOption;
}

/** Portrait photo card with the story's title, byline and call to read over the image. */
export function TripperProfileStoryCard({ copy, name, story }: TripperProfileStoryCardProps) {
  const minutes = story.minutes ? interpolateTemplate(copy.minutes, { minutes: String(story.minutes) }) : null;

  return (
    <Link
      className={cn(
        "group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-xl bg-deep-teal-dark p-[18px] text-white",
        "sm:p-5",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-feature",
      )}
      data-component="TripperProfileStoryCard"
      href={story.href}
    >
      <Img
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 82vw"
        src={story.imageUrl}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 via-45% to-transparent to-75%"
      />
      <span className="pointer-events-none relative flex flex-col items-start gap-2">
        <span className="text-[11px] font-semibold uppercase leading-normal tracking-[0.14em] text-feature">
          {[story.category, minutes].filter(Boolean).join(" · ")}
        </span>
        <span className="font-barlow-condensed text-[27px] font-bold leading-[1.08] tracking-[-0.025em] sm:text-[29px]">
          {story.title}
        </span>
        <span className="text-xs">{interpolateTemplate(copy.byline, { author: story.author ?? name })}</span>
        <span className="mt-1 rounded border border-white px-3 py-2 text-[11px] font-semibold uppercase leading-[1.2] tracking-[0.12em]">
          {copy.read}
        </span>
      </span>
    </Link>
  );
}
