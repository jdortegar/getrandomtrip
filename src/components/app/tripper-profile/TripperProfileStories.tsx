"use client";

import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import { TripperProfileStoryCard } from "@/components/app/tripper-profile/TripperProfileStoryCard";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileStoryOption, TripperProfileStorySource } from "@/types/tripper";

interface TripperProfileStoriesProps {
  copy: TripperPublicProfileDict["stories"];
  /** Used in the editorial-fallback note ("while Nico prepares…"). */
  firstName: string;
  /** Byline for the Tripper's own stories. */
  name: string;
  source: TripperProfileStorySource;
  stories: TripperProfileStoryOption[];
}

const START_ALIGNED = { align: "start" } as const;

/** Heading beside the featured stories; Randomtrip's editorial picks (with their own bylines) when the Tripper has none. */
export function TripperProfileStories({
  copy,
  firstName,
  name,
  source,
  stories,
}: TripperProfileStoriesProps) {
  if (stories.length === 0) return null;
  const isEditorial = source === "editorial";
  const title = isEditorial ? copy.editorialTitle : copy.title;

  return (
    <section
      aria-labelledby="tripper-stories-title"
      className="scroll-mt-32 overflow-x-clip py-12 md:py-16"
      data-component="TripperProfileStories"
      id={TRIPPER_PROFILE_ANCHORS.stories}
    >
      <div
        className={cn(
          "rt-container grid grid-cols-1 gap-[18px]",
          "lg:grid-cols-[minmax(0,320fr)_minmax(0,838fr)] lg:items-center lg:gap-14",
        )}
      >
        <header>
          <TripperProfileEyebrow>
            {isEditorial ? copy.editorialEyebrow : copy.eyebrow}
          </TripperProfileEyebrow>
          <h2
            className={cn(
              "mt-[18px] font-barlow-condensed text-4xl font-bold uppercase leading-[1.02] tracking-[-0.01em] text-ink",
              "lg:text-[53px] lg:leading-[1.02]",
            )}
            id="tripper-stories-title"
          >
            {title}
          </h2>
          <p className={cn("mt-3 text-neutral-600", "lg:mt-6 lg:whitespace-pre-line")}>
            {isEditorial ? interpolateTemplate(copy.editorialAside, { name: firstName }) : copy.aside}
          </p>
        </header>
        <EmblaCarousel
          arrowsClassName="p-0!"
          bleedRight
          options={START_ALIGNED}
          overflow="right"
          slideClassName="sm:flex-[0_0_45%] lg:flex-[0_0_37%]"
          slidesPerView={2}
          staticAlign="start"
          wrapperClassName="max-w-none p-0!"
        >
          {stories.map((story) => (
            <TripperProfileStoryCard copy={copy} key={story.id} name={name} story={story} />
          ))}
        </EmblaCarousel>
      </div>
    </section>
  );
}
