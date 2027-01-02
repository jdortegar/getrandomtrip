import type { TripperProfileIssueField } from "@/lib/tripper-profile/progress";

/**
 * Element that gets the focus when the Tripper opens a problem from the list.
 * The gallery, LinkedIn and website are stored but have no field: they open their step.
 */
export const TRIPPER_PROFILE_FIELD_IDS: Record<TripperProfileIssueField, string> = {
  affinities: "profile-affinity-custom",
  archetype: "profile-archetype",
  bioBody: "profile-bio-body",
  bioLead: "profile-bio-lead",
  bioMore: "profile-bio-more",
  bioTitle: "profile-bio-title",
  city: "profile-city",
  countryCode: "profile-country",
  cover: "profile-cover-button",
  featuredStoryIds: "stories-search",
  gallery: "media-provider",
  headline: "profile-headline",
  linkedinUrl: "media-provider",
  mediaItems: "media-provider",
  name: "profile-name",
  places: "atlas-country",
  portrait: "profile-portrait-button",
  brandName: "profile-brand-name",
  travelTypes: "profile-type-solo",
  websiteUrl: "media-provider",
};
