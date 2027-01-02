import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { TRIPPER_PROFILE_ARCHETYPES } from "@/lib/constants/TRIPPER_PROFILE_ARCHETYPES";
import type { TravelerTypeSlug } from "@/lib/data/traveler-types";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type {
  TripperProfileAffinity,
  TripperProfileBio,
  TripperProfileMediaItem,
  TripperProfileMediaProvider,
  TripperProfilePlace,
  TripperProfileStatus,
  TripperProfileStoryOption,
} from "@/types/tripper";

// ============================================================================
// Tripper Profile: what is stored, for both the draft and the submitted copies
// ============================================================================

/** Text in both languages. An empty one falls back to the language the Tripper writes in. */
export type LocalizedText = Record<Locale, string>;

export type TripperProfileArchetype = (typeof TRIPPER_PROFILE_ARCHETYPES)[number];

/** An uploaded photo and which part of it stays visible when it is cropped to fit. */
export interface TripperProfileFramedImage {
  url: string;
  /** Horizontal focus, 0 (left) to 100 (right). */
  x: number;
  /** Vertical focus, 0 (top) to 100 (bottom). */
  y: number;
}

/** From Randomtrip's list, or written by the Tripper. */
export type TripperProfileAffinityChoice =
  | { key: TripperProfileAffinity; kind: "listed" }
  | { kind: "custom"; label: LocalizedText };

export interface TripperProfileTravelType {
  /** Empty shows Randomtrip's own photo for that type. */
  imageUrl: string;
  /** Kept when switched off, so its photo is not lost. */
  isSelected: boolean;
  type: TravelerTypeSlug;
}

export interface TripperProfileStoredPlace {
  /** Empty when the place is a whole country. */
  city: string;
  coordinates: { lat: number; lng: number } | null;
  /** ISO 3166-1 alpha-2 code. */
  countryCode: string;
  id: string;
  isLocalExpert: boolean;
}

/** A place of the public map with the articles about it. */
export interface TripperProfileAtlasPlace extends TripperProfilePlace {
  stories: TripperProfileStoryOption[];
}

export interface TripperProfileStoredMediaItem {
  id: string;
  isVisible: boolean;
  posterUrl: string;
  provider: TripperProfileMediaProvider;
  title: LocalizedText;
  /** Public post URL, or the uploaded video when provider is "upload". */
  url: string;
}

export interface TripperProfileStoredGalleryItem {
  caption: LocalizedText;
  id: string;
  kind: "photo" | "video";
  url: string;
}

/**
 * Everything the review covers. The public URL is not here: it applies
 * immediately, without review.
 */
export interface TripperProfileContent {
  affinities: TripperProfileAffinityChoice[];
  archetype: TripperProfileArchetype | null;
  bio: {
    body: LocalizedText;
    lead: LocalizedText;
    /** Anecdote or ritual that closes the bio. */
    more: LocalizedText;
    title: LocalizedText;
  };
  city: string;
  /** ISO 3166-1 alpha-2 code of the country of residence; empty until chosen. */
  countryCode: string;
  cover: TripperProfileFramedImage;
  /** Blog post IDs, in display order. Shown only if the post is published and theirs. */
  featuredStoryIds: string[];
  gallery: TripperProfileStoredGalleryItem[];
  headline: LocalizedText;
  linkedinUrl: string;
  mediaItems: TripperProfileStoredMediaItem[];
  name: string;
  places: TripperProfileStoredPlace[];
  portrait: TripperProfileFramedImage;
  /** Brand used in buttons and texts; the header keeps `name`. Missing in profiles saved before it existed; empty uses the public name. */
  brandName?: string;
  /** Language the Tripper writes in; required texts are checked in this one. */
  sourceLocale: Locale;
  travelTypes: TripperProfileTravelType[];
  websiteUrl: string;
}

/** The profile in one language, with every label written out: what a visitor sees. */
export interface TripperProfileView {
  bio: TripperProfileBio;
  featuredStoryIds: string[];
  identity: {
    /** Empty until the Tripper picks one. */
    archetype: string;
    city: string;
    /** ISO 3166-1 alpha-2 code. */
    countryCode: string;
    cover: TripperProfileFramedImage;
    /** Generated; nobody writes it. */
    coverAlt: string;
    headline: string;
    name: string;
    portrait: TripperProfileFramedImage;
    /** How buttons and texts refer to the Tripper: the brand, or the first word of `name`. */
    casualName: string;
  };
  linkedinUrl: string;
  mediaItems: TripperProfileMediaItem[];
  places: TripperProfilePlace[];
  /** Only the selected ones. */
  travelTypes: { imageUrl: string; type: TravelerTypeSlug }[];
  websiteUrl: string;
}

/** One problem found in a profile, tied to the field that has it. */
export interface TripperProfileIssue {
  code: "invalid" | "required" | "too_long" | "too_many" | "too_short";
  /** Dotted path inside the content, such as "bio.body.es". */
  path: string;
}

/** Response of `GET /api/tripper-profiles/[userId]`. */
export interface TripperProfileDraftResponse {
  content: TripperProfileContent;
  /** True when the draft changed after the last version was submitted. */
  hasUnsubmittedChanges: boolean;
  /** ISO 8601; null until a version is approved. */
  publishedAt: string | null;
  /** What the admin asked to change; only while status is CHANGES_REQUESTED. */
  reviewNote: string | null;
  /** 0 until the draft is saved for the first time. */
  revision: number;
  /** ISO 8601; null until the draft is saved for the first time. */
  savedAt: string | null;
  /** Who saved last: the person it belongs to or an admin. */
  savedBy: "owner" | "randomtrip" | null;
  status: TripperProfileStatus;
  /** The version in review. While there is one, only admins can change the draft. */
  waitingVersionId: string | null;
}

/** One submitted profile in the admin queue. */
export interface WaitingTripperProfile {
  id: string;
  /** ISO 8601. */
  submittedAt: string;
  tripper: { email: string; id: string; name: string };
}

/** What every step of the profile editor receives. */
export interface ProfileStepProps {
  content: TripperProfileContent;
  copy: TripperProfileEditorDict;
  /** Language of the page: labels and country names. */
  locale: Locale;
  /** Applies to the latest content, so it is safe after an upload. */
  onChange: (update: (current: TripperProfileContent) => TripperProfileContent) => void;
  /** Validates and stores a file; null when it was refused. */
  onFile: (file: File, kind: "image" | "video") => Promise<string | null>;
  /** Language of the texts being edited: the original one or its translation. */
  textLocale: Locale;
}

/** What the editor needs when an admin fills or reviews someone else's profile. */
export interface TripperProfileEditorAdmin {
  /** Where to go after publishing or asking for changes. */
  backHref: string;
  copy: TripperProfileReviewDict;
  isTripper: boolean;
  name: string;
}
