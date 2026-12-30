"use client";

import { useState } from "react";
import { useEmblaSnapshot } from "@/components/EmblaCarousel/useEmblaSnapshot";
import { TripperProfileStoryCard } from "@/components/app/tripper-profile/TripperProfileStoryCard";
import { ButtonV2 } from "@/components/ui/ButtonV2";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileStoryOption } from "@/types/tripper";

interface TripperProfileStoriesCarouselProps {
  ariaLabel: string;
  carouselCopy: TripperPublicProfileDict["carousel"];
  copy: TripperPublicProfileDict["stories"];
  name: string;
  stories: TripperProfileStoryOption[];
}

const NAV_CLASS = "min-h-11 rounded-md px-3 text-[13px] sm:min-h-9";

/** Story cards with a peek of the next one; buttons above, position dots below. */
export function TripperProfileStoriesCarousel({
  ariaLabel,
  carouselCopy,
  copy,
  name,
  stories,
}: TripperProfileStoriesCarouselProps) {
  const [api, setApi] = useState<CarouselApi>();
  const canPrev = useEmblaSnapshot(api, (current) => current.canScrollPrev(), false);
  const canNext = useEmblaSnapshot(api, (current) => current.canScrollNext(), false);
  const selected = useEmblaSnapshot(api, (current) => current.selectedScrollSnap(), 0);
  const stops = useEmblaSnapshot(api, (current) => current.scrollSnapList().length, 1);
  // Kept in the layout so the cards don't jump when the carousel measures itself.
  const controlsClass = stops > 1 ? undefined : "invisible";

  return (
    <Carousel aria-label={ariaLabel} data-component="TripperProfileStoriesCarousel" opts={{ align: "start" }} setApi={setApi}>
      <div className={cn("mb-3.5 flex justify-end gap-2", controlsClass)}>
        <ButtonV2 className={NAV_CLASS} disabled={!canPrev} onClick={() => api?.scrollPrev()} size="sm">
          {carouselCopy.previous}
        </ButtonV2>
        <ButtonV2 className={NAV_CLASS} disabled={!canNext} onClick={() => api?.scrollNext()} size="sm">
          {carouselCopy.next}
        </ButtonV2>
      </div>
      <CarouselContent className="-ml-3">
        {stories.map((story) => (
          <CarouselItem className={cn("basis-[82%] pl-3", "sm:basis-[45%] lg:basis-[37%]")} key={story.id}>
            <TripperProfileStoryCard copy={copy} name={name} story={story} />
          </CarouselItem>
        ))}
      </CarouselContent>
      <div aria-hidden className={cn("mt-5 flex justify-center gap-1.5", controlsClass)}>
        {Array.from({ length: stops }, (_, index) => (
          <span
            className={cn(
              "h-[7px] rounded-full transition-all motion-reduce:transition-none",
              index === selected ? "w-6 bg-primary" : "w-[7px] bg-primary/30",
            )}
            key={index}
          />
        ))}
      </div>
    </Carousel>
  );
}
