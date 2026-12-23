import type { TripperProfileIssueField } from "@/lib/tripper-profile/progress";

/** Element that gets the focus when the Tripper opens a problem from the list. */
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
  gallery: "gallery-add",
  headline: "profile-headline",
  linkedinUrl: "media-linkedin",
  mediaItems: "media-provider",
  name: "profile-name",
  places: "atlas-country",
  portrait: "profile-portrait-button",
  travelTypes: "profile-type-solo",
  websiteUrl: "media-website",
};
