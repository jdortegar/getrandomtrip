import { TripperProfileJourneyCard } from "@/components/app/tripper-profile/TripperProfileJourneyCard";
import { TripperProfileSectionHeading } from "@/components/app/tripper-profile/TripperProfileSectionHeading";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperProfileEditorDict, TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileView } from "@/types/tripperProfile";

interface TripperProfileJourneyCardsProps {
  cards: TripperProfileView["travelTypes"];
  copy: TripperPublicProfileDict["journeys"];
  /** Where each card starts the booking flow (with the Tripper attributed). */
  hrefs: Record<TripperProfileTravelerType, string>;
  name: string;
  portrait: TripperProfileView["identity"]["portrait"];
  /** Averages of real reviews out of 5; a type without one shows no rating. */
  ratings?: Partial<Record<TripperProfileTravelerType, string>>;
  typeCopy: TripperProfileEditorDict["travelerTypes"]["types"];
}

/** One photo card per active traveler type, signed by the Tripper. */
export function TripperProfileJourneyCards({
  cards,
  copy,
  hrefs,
  name,
  portrait,
  ratings,
  typeCopy,
}: TripperProfileJourneyCardsProps) {
  const firstName = name.trim().split(/\s+/)[0] ?? name;

  return (
    <section
      aria-labelledby="tripper-journeys-title"
      className="rt-container scroll-mt-32 py-12 md:py-16"
      data-component="TripperProfileJourneyCards"
      id={TRIPPER_PROFILE_ANCHORS.journeys}
    >
      <TripperProfileSectionHeading
        aside={<span className="block text-left">{copy.aside}</span>}
        eyebrow={<span className="normal-case">{interpolateTemplate(copy.eyebrow, { name })}</span>}
        id="tripper-journeys-title"
        isWide
        title={interpolateTemplate(copy.title, { name: firstName })}
      />
      <ul className={cn("grid grid-cols-1 gap-5", "sm:grid-cols-2 lg:grid-cols-3 lg:gap-6")}>
        {cards.map(({ imageUrl, type }) => (
          <li key={type}>
            <TripperProfileJourneyCard
              authorLabel={copy.byTripper}
              authorName={name}
              cta={copy.ctas[type]}
              description={copy.taglines[type]}
              href={hrefs[type]}
              imageUrl={imageUrl}
              portrait={portrait}
              product={typeCopy[type].product}
              rating={ratings?.[type]}
              title={typeCopy[type].label}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
