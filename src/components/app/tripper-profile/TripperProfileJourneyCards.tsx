"use client";

import { TripperProfileJourneyCard } from "@/components/app/tripper-profile/TripperProfileJourneyCard";
import { TripperProfileSectionHeading } from "@/components/app/tripper-profile/TripperProfileSectionHeading";
import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import { PREVIEW_TRAVELER_TYPES } from "@/lib/data/traveler-types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict, TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileView } from "@/types/tripperProfile";

/** One row on desktop; with more travel types the cards become a carousel. */
const GRID_LIMIT = 3;

interface TripperProfileJourneyCardsProps {
  cards: TripperProfileView["travelTypes"];
  copy: TripperPublicProfileDict["journeys"];
  /** Where each card starts the booking flow (with the Tripper attributed). */
  hrefs: Record<TripperProfileTravelerType, string>;
  name: string;
  /** Types with an active experience; the others are signed by Randomtrip. Without it, all are the Tripper's. */
  offeredTypes?: TripperProfileTravelerType[];
  portrait: TripperProfileView["identity"]["portrait"];
  /** Averages of real reviews out of 5; a type without one shows no rating. */
  ratings?: Partial<Record<TripperProfileTravelerType, string>>;
  typeCopy: TripperProfileEditorDict["travelerTypes"]["types"];
}

/** One photo card per travel type, signed by the Tripper or, without an active experience, by Randomtrip. */
export function TripperProfileJourneyCards({
  cards,
  copy,
  hrefs,
  name,
  offeredTypes,
  portrait,
  ratings,
  typeCopy,
}: TripperProfileJourneyCardsProps) {
  const firstName = name.trim().split(/\s+/)[0] ?? name;
  const title = interpolateTemplate(copy.title, { name: firstName });
  const items = cards.map(({ imageUrl, type }) => {
    const isComingSoon = PREVIEW_TRAVELER_TYPES.includes(type);
    const isByTripper = offeredTypes?.includes(type) ?? true;
    return (
      <TripperProfileJourneyCard
        authorLabel={isByTripper ? copy.byTripper : copy.byRandomtrip}
        authorName={isByTripper ? name : "Randomtrip"}
        cta={isComingSoon ? copy.comingSoon : copy.ctas[type]}
        description={copy.taglines[type]}
        href={isComingSoon ? undefined : hrefs[type]}
        imageUrl={imageUrl}
        key={type}
        portrait={isByTripper ? portrait : undefined}
        product={typeCopy[type].product}
        rating={ratings?.[type]}
        title={typeCopy[type].label}
      />
    );
  });

  return (
    <section
      aria-labelledby="tripper-journeys-title"
      className="scroll-mt-32 py-12 md:py-16"
      data-component="TripperProfileJourneyCards"
      id="journeys"
    >
      <div className="rt-container">
        <TripperProfileSectionHeading
          aside={copy.aside}
          eyebrow={interpolateTemplate(copy.eyebrow, { name })}
          id="tripper-journeys-title"
          title={title}
        />
      </div>
      {cards.length > GRID_LIMIT ? (
        <EmblaCarousel overflow="both" slidesPerView={GRID_LIMIT}>
          {items}
        </EmblaCarousel>
      ) : (
        <ul className={cn("rt-container grid grid-cols-1 gap-5", "sm:grid-cols-2 lg:grid-cols-3 lg:gap-6")}>
          {items.map((item) => (
            <li key={item.key}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
