import { TripperProfileStoriesCarousel } from "@/components/app/tripper-profile/TripperProfileStoriesCarousel";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileStoryOption, TripperProfileStorySource } from "@/types/tripper";

interface TripperProfileStoriesProps {
  carouselCopy: TripperPublicProfileDict["carousel"];
  copy: TripperPublicProfileDict["stories"];
  /** Used in the editorial-fallback note ("while Nico prepares…"). */
  firstName: string;
  /** Byline for the Tripper's own stories. */
  name: string;
  source: TripperProfileStorySource;
  stories: TripperProfileStoryOption[];
}

/** Heading beside the featured stories; Randomtrip's editorial picks (with their own bylines) when the Tripper has none. */
export function TripperProfileStories({
  carouselCopy,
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
      className={cn(
        "rt-container grid scroll-mt-32 grid-cols-1 gap-[18px] py-12",
        "md:py-16",
        "lg:grid-cols-[minmax(0,320fr)_minmax(0,838fr)] lg:items-center lg:gap-14",
      )}
      data-component="TripperProfileStories"
      id={TRIPPER_PROFILE_ANCHORS.stories}
    >
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
          {isEditorial ? copy.editorialEyebrow : copy.eyebrow}
        </p>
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
      <TripperProfileStoriesCarousel ariaLabel={title} carouselCopy={carouselCopy} copy={copy} name={name} stories={stories} />
    </section>
  );
}
