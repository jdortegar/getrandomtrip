"use client";

import { TripperProfileMediaCard } from "@/components/app/tripper-profile/TripperProfileMediaCard";
import { TripperProfileSectionHeading } from "@/components/app/tripper-profile/TripperProfileSectionHeading";
import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { getVisibleMediaItems } from "@/lib/helpers/tripperPublicProfile";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileMediaItem } from "@/types/tripper";

interface TripperProfileMediaCarouselProps {
  copy: TripperPublicProfileDict["media"];
  items: TripperProfileMediaItem[];
  name: string;
}

const START_ALIGNED = { align: "start" } as const;

/** "Social media": visible videos/posts, each opening in a modal. */
export function TripperProfileMediaCarousel({ copy, items, name }: TripperProfileMediaCarouselProps) {
  const visible = getVisibleMediaItems(items);
  if (visible.length === 0) return null;
  const title = interpolateTemplate(copy.title, { name });

  return (
    <section aria-labelledby="tripper-media-title" className="py-12 md:py-16" data-component="TripperProfileMediaCarousel">
      <div className="rt-container">
        <TripperProfileSectionHeading aside={copy.aside} eyebrow={copy.eyebrow} id="tripper-media-title" title={title} />
      </div>
      <EmblaCarousel
        options={START_ALIGNED}
        overflow="both"
        slideClassName="self-stretch"
        slidesPerView={3}
        staticAlign="start"
      >
        {visible.map((item, index) => (
          <TripperProfileMediaCard
            copy={copy}
            index={index + 1}
            item={item}
            key={item.id}
          />
        ))}
      </EmblaCarousel>
    </section>
  );
}
