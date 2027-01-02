import type { ReactNode } from "react";
import { TripperProfileAbout } from "@/components/app/tripper-profile/TripperProfileAbout";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileClosing } from "@/components/app/tripper-profile/TripperProfileClosing";
import { TripperProfileExpertiseStrip } from "@/components/app/tripper-profile/TripperProfileExpertiseStrip";
import { TripperProfileFaq } from "@/components/app/tripper-profile/TripperProfileFaq";
import { TripperProfileHero } from "@/components/app/tripper-profile/TripperProfileHero";
import { TripperProfileJourneyCards } from "@/components/app/tripper-profile/TripperProfileJourneyCards";
import { TripperProfileMobileCta } from "@/components/app/tripper-profile/TripperProfileMobileCta";
import { TripperProfileMediaCarousel } from "@/components/app/tripper-profile/TripperProfileMediaCarousel";
import { TripperProfileStories } from "@/components/app/tripper-profile/TripperProfileStories";
import { TripperProfileSubnav } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { resolveProfileStories } from "@/lib/helpers/tripperPublicProfile";
import type { TripperProfileEditorDict, TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileSectionId, TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileView } from "@/types/tripperProfile";

interface TripperPublicProfileProps {
  collectionNumber?: string;
  copy: TripperPublicProfileDict;
  /** Randomtrip editorial picks shown when the Tripper features no stories. */
  editorialStories: TripperProfileStoryOption[];
  journeyHrefs: Record<TripperProfileTravelerType, string>;
  locale: string;
  /** Types with an active experience; the others are signed by Randomtrip. Without it, all are the Tripper's. */
  offeredTypes?: TripperProfileTravelerType[];
  /** Averages of real reviews; a type without them shows no rating. */
  ratings?: Partial<Record<TripperProfileTravelerType, string>>;
  /** The Tripper's own published stories (featured ones are picked by id). */
  stories: TripperProfileStoryOption[];
  /** Reviews of real travelers, before the questions. */
  testimonials?: ReactNode;
  /** Traveler-type names, shared with the editor. */
  typeCopy: TripperProfileEditorDict["travelerTypes"]["types"];
  view: TripperProfileView;
}

/** The public Tripper profile, from a published copy or from the draft being edited. */
export function TripperPublicProfile({
  collectionNumber,
  copy,
  editorialStories,
  journeyHrefs,
  locale,
  offeredTypes,
  ratings,
  stories,
  testimonials,
  typeCopy,
  view,
}: TripperPublicProfileProps) {
  const { identity, travelTypes } = view;
  const { casualName } = identity;
  const featured = resolveProfileStories(view.featuredStoryIds, stories, editorialStories);
  const { affinities, body, lead, more, title } = view.bio;
  const hasContent: Record<TripperProfileSectionId, boolean> = {
    about: affinities.length > 0 || [body, lead, more, title].some((text) => text.trim()),
    atlas: view.places.length > 0 || stories.some(({ destinations }) => destinations?.length),
    journeys: travelTypes.length > 0,
    stories: featured.stories.length > 0,
  };

  return (
    <div className="bg-ground text-ink" data-component="TripperPublicProfile">
      <TripperProfileSubnav copy={copy.subnav} casualName={casualName} hasContent={hasContent} />
      <TripperProfileHero
        collectionNumber={collectionNumber}
        copy={copy.hero}
        hasAbout={hasContent.about}
        identity={identity}
        locale={locale}
      />
      <TripperProfileExpertiseStrip
        copy={copy.strip}
        casualName={casualName}
        hasAtlas={hasContent.atlas}
        typeLabels={travelTypes.map(({ type }) => typeCopy[type].label)}
      />
      {hasContent.journeys ? (
        <TripperProfileJourneyCards
          cards={travelTypes}
          copy={copy.journeys}
          hrefs={journeyHrefs}
          name={identity.name}
          offeredTypes={offeredTypes}
          portrait={identity.portrait}
          ratings={ratings}
          casualName={casualName}
          typeCopy={typeCopy}
        />
      ) : null}
      {hasContent.about ? (
        <TripperProfileAbout bio={view.bio} copy={copy.about} name={identity.name} portrait={identity.portrait} />
      ) : null}
      <TripperProfileMediaCarousel copy={copy.media} items={view.mediaItems} name={identity.name} />
      {hasContent.atlas ? (
        <TripperProfileAtlas copy={copy.atlas} casualName={casualName} locale={locale} places={view.places} stories={stories} />
      ) : null}
      <TripperProfileStories copy={copy.stories} casualName={casualName} name={identity.name} source={featured.source} stories={featured.stories} />
      {testimonials}
      <TripperProfileFaq copy={copy.faq} />
      <TripperProfileClosing copy={copy.closing} casualName={casualName} />
      <TripperProfileMobileCta copy={copy.mobileCta} casualName={casualName} />
      <div aria-hidden className="h-16 md:hidden" />
    </div>
  );
}
