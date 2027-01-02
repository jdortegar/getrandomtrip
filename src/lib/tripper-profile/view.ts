import { TRAVELER_TYPE_SLUGS, getPublicTravelerTypeSlugs, getTravelerTypeOptions } from "@/lib/data/traveler-types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import type { Locale } from "@/lib/i18n/config";
import { getLocalizedText, splitCountry } from "@/lib/tripper-profile/content";
import { isTypeOffered } from "@/lib/utils/traveler-card";
import type { TripperProfileAffinity, TripperProfileTravelerType } from "@/types/tripper";
import type {
  LocalizedText,
  TripperProfileArchetype,
  TripperProfileContent,
  TripperProfileView,
} from "@/types/tripperProfile";

export interface ProfileViewLabels {
  affinities: Record<TripperProfileAffinity, string>;
  archetypes: Record<TripperProfileArchetype, string>;
  /** Description of the cover for those who cannot see it; takes `{{name}}`. */
  coverAlt: string;
}

/** Types among those of the Tripper's active experiences, which can be stored in any case. */
export function offeredTravelerTypes(experienceTypes: string[] | null | undefined): TripperProfileTravelerType[] {
  return TRAVELER_TYPE_SLUGS.filter((type) => isTypeOffered(experienceTypes, type));
}

/** The selected types; all the available ones if there are none, so the page always offers a way to book. */
function shownTravelTypes({ travelTypes }: TripperProfileContent) {
  const selected = travelTypes.filter((card) => card.isSelected);
  return selected.length > 0 ? selected : getPublicTravelerTypeSlugs().map((type) => ({ imageUrl: "", type }));
}

/** How the page refers to the Tripper outside the header: their brand, or the first word of the public one. */
function resolveCasualName({ brandName, name }: TripperProfileContent): string {
  return brandName?.trim() || (name.trim().split(/\s+/)[0] ?? "");
}

/** The profile as a visitor reads it in one language. */
export function toProfileView(
  content: TripperProfileContent,
  locale: Locale,
  labels: ProfileViewLabels,
): TripperProfileView {
  // Profiles saved before the country had its own field can carry it in the city too.
  const split = splitCountry(content.city);
  const text = (value: LocalizedText) => getLocalizedText(value, locale, content.sourceLocale);
  const defaultPhotos = new Map(getTravelerTypeOptions(locale).map(({ img, key }) => [key, img]));

  return {
    bio: {
      affinities: content.affinities.map((affinity) =>
        affinity.kind === "listed" ? labels.affinities[affinity.key] : text(affinity.label),
      ),
      body: text(content.bio.body),
      lead: text(content.bio.lead),
      more: text(content.bio.more),
      title: text(content.bio.title),
    },
    featuredStoryIds: content.featuredStoryIds,
    identity: {
      archetype: content.archetype ? labels.archetypes[content.archetype] : "",
      city: split.countryCode === content.countryCode ? split.city : content.city,
      countryCode: content.countryCode,
      cover: content.cover,
      coverAlt: interpolateTemplate(labels.coverAlt, { name: content.name }),
      headline: text(content.headline),
      name: content.name,
      portrait: content.portrait,
      casualName: resolveCasualName(content),
    },
    linkedinUrl: content.linkedinUrl,
    mediaItems: content.mediaItems.map((item) => ({ ...item, title: text(item.title) })),
    places: content.places.map(({ city, coordinates, ...place }) => ({
      ...place,
      ...(city ? { city } : {}),
      ...(coordinates ? { coordinates } : {}),
    })),
    travelTypes: shownTravelTypes(content).map(({ imageUrl, type }) => ({
      imageUrl: imageUrl || (defaultPhotos.get(type) ?? ""),
      type,
    })),
    websiteUrl: content.websiteUrl,
  };
}
