import { getTravelerTypeOptions } from "@/lib/data/traveler-types";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import type { Locale } from "@/lib/i18n/config";
import { getLocalizedText } from "@/lib/tripper-profile/content";
import type { TripperProfileAffinity } from "@/types/tripper";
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

/** The profile as a visitor reads it in one language. */
export function toProfileView(
  content: TripperProfileContent,
  locale: Locale,
  labels: ProfileViewLabels,
): TripperProfileView {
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
    gallery: content.gallery.map((item) => ({ ...item, caption: text(item.caption) })),
    identity: {
      archetype: content.archetype ? labels.archetypes[content.archetype] : "",
      city: content.city,
      countryCode: content.countryCode,
      cover: content.cover,
      coverAlt: interpolateTemplate(labels.coverAlt, { name: content.name }),
      headline: text(content.headline),
      name: content.name,
      portrait: content.portrait,
    },
    linkedinUrl: content.linkedinUrl,
    mediaItems: content.mediaItems.map((item) => ({ ...item, title: text(item.title) })),
    places: content.places.map(({ city, coordinates, ...place }) => ({
      ...place,
      ...(city ? { city } : {}),
      ...(coordinates ? { coordinates } : {}),
    })),
    travelTypes: content.travelTypes
      .filter((card) => card.isSelected)
      .map(({ imageUrl, type }) => ({ imageUrl: imageUrl || (defaultPhotos.get(type) ?? ""), type })),
    websiteUrl: content.websiteUrl,
  };
}
