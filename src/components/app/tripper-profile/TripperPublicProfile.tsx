import { TripperProfileAbout } from "@/components/app/tripper-profile/TripperProfileAbout";
import { TripperProfileAtlas } from "@/components/app/tripper-profile/TripperProfileAtlas";
import { TripperProfileClosing } from "@/components/app/tripper-profile/TripperProfileClosing";
import { TripperProfileExpertiseStrip } from "@/components/app/tripper-profile/TripperProfileExpertiseStrip";
import { TripperProfileFaq } from "@/components/app/tripper-profile/TripperProfileFaq";
import { TripperProfileGalleryCarousel } from "@/components/app/tripper-profile/TripperProfileGalleryCarousel";
import { TripperProfileHero } from "@/components/app/tripper-profile/TripperProfileHero";
import { TripperProfileJourneyCards } from "@/components/app/tripper-profile/TripperProfileJourneyCards";
import { TripperProfileMobileCta } from "@/components/app/tripper-profile/TripperProfileMobileCta";
import { TripperProfileMediaCarousel } from "@/components/app/tripper-profile/TripperProfileMediaCarousel";
import { TripperProfileStories } from "@/components/app/tripper-profile/TripperProfileStories";
import { TripperProfileSubnav } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { resolveProfileStories } from "@/lib/helpers/tripperPublicProfile";
import type { TripperProfileEditorDict, TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileView } from "@/types/tripperProfile";

interface TripperPublicProfileProps {
  collectionNumber?: string;
  copy: TripperPublicProfileDict;
  /** Randomtrip editorial picks shown when the Tripper features no stories. */
  editorialStories: TripperProfileStoryOption[];
  journeyHrefs: Record<TripperProfileTravelerType, string>;
  locale: string;
  /** The Tripper's own published stories (featured ones are picked by id). */
  stories: TripperProfileStoryOption[];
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
  stories,
  typeCopy,
  view,
}: TripperPublicProfileProps) {
  const { identity, travelTypes } = view;
  const firstName = identity.name.trim().split(/\s+/)[0] ?? identity.name;
  const featured = resolveProfileStories(view.featuredStoryIds, stories, editorialStories);
  const storyHrefs = Object.fromEntries(stories.map((story) => [story.id, story.href]));

  return (
    <div className="bg-ground text-ink" data-component="TripperPublicProfile">
      <TripperProfileSubnav copy={copy.subnav} firstName={firstName} />
      <TripperProfileHero
        collectionNumber={collectionNumber}
        copy={copy.hero}
        identity={identity}
        locale={locale}
      />
      <TripperProfileExpertiseStrip
        copy={copy.strip}
        firstName={firstName}
        typeLabels={travelTypes.map(({ type }) => typeCopy[type].label)}
      />
      {travelTypes.length > 0 ? (
        <TripperProfileJourneyCards
          cards={travelTypes}
          copy={copy.journeys}
          hrefs={journeyHrefs}
          name={identity.name}
          portrait={identity.portrait}
          typeCopy={typeCopy}
        />
      ) : null}
      <TripperProfileAbout
        bio={view.bio}
        copy={copy.about}
        name={identity.name}
        portrait={identity.portrait}
      />
      <TripperProfileMediaCarousel carouselCopy={copy.carousel} copy={copy.media} items={view.mediaItems} name={identity.name} />
      <TripperProfileGalleryCarousel carouselCopy={copy.carousel} copy={copy.gallery} items={view.gallery} name={firstName} />
      {view.places.length > 0 ? (
        <TripperProfileAtlas copy={copy.atlas} firstName={firstName} locale={locale} places={view.places} storyHrefs={storyHrefs} />
      ) : null}
      <TripperProfileStories carouselCopy={copy.carousel} copy={copy.stories} firstName={firstName} name={identity.name} source={featured.source} stories={featured.stories} />
      <TripperProfileFaq copy={copy.faq} />
      <TripperProfileClosing copy={copy.closing} firstName={firstName} />
      <TripperProfileMobileCta copy={copy.mobileCta} firstName={firstName} />
      <div aria-hidden className="h-16 md:hidden" />
    </div>
  );
}
