import type { TravelerTypeCardData } from "@/lib/utils/traveler-card";
import type { TripperPriceOverrides } from "@/lib/pricing/tripper-price-overrides";

// ============================================================================
// Tripper Types - Database Models
// ============================================================================

export type TravellerType =
  | "solo"
  | "couple"
  | "family"
  | "group"
  | "honeymoon"
  | "paws";
export type TierLevel =
  | "essenza"
  | "modo-explora"
  | "explora-plus"
  | "bivouac"
  | "atelier-getaway";
export type UserRole = "TRAVELER" | "TRIPPER" | "ADMIN";
export type OwnerType = "CUSTOMER" | "TRIPPER" | "ADMIN";
export type RouteStatus =
  | "draft"
  | "in_review"
  | "needs_changes"
  | "approved"
  | "published"
  | "archived";
export type TripperLevel = "rookie" | "pro" | "elite";

/** Tripper's own reputation tier (settings/profile) — distinct from TripperLevel, which is a route/package product level. */
export type TripperTierLevel =
  | "wanderer"
  | "scout"
  | "navigator"
  | "pioneer"
  | "luminary";
export const TRIPPER_TIER_ORDER: readonly TripperTierLevel[] = [
  "wanderer",
  "scout",
  "navigator",
  "pioneer",
  "luminary",
];
export type TripperTierCopy = Record<TripperTierLevel, string>;

export type SocialNetwork =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "facebook"
  | "twitter"
  | "pinterest"
  | "linkedin"
  | "whatsapp";

export interface SocialLink {
  network: SocialNetwork;
  handle: string;
}

// Tripper Route
export interface TripperRoute {
  id: string;
  title: string;
  slug: string;
  destinationHints: string[];
  country: string;
  durationNights: number;
  productLevel: TripperLevel;
  pricePerPersonCapUSD: number;
  status: RouteStatus;
  qaScore?: number;
  nps?: number;
  updatedAt: string;
  createdAt: string;
}

/**
 * Legacy mock shape, still read by the demo tripper store. The earnings page no
 * longer uses it: see {@link TripperCommissions}.
 */
export interface Earning {
  id: string;
  month: string;
  bookings: number;
  baseCommissionUSD: number;
  bonusUSD: number;
  totalUSD: number;
  status: "pending" | "paid" | "processing";
  payoutDate?: string;
}

// Tripper commissions (new rules: Landing, Linked and the Landing Tripper's referrer)

/** `PRIOR_SYSTEM`: paid before commissions were frozen; listed with no amount. */
export type TripperCommissionState = "PENDING_CALCULATION" | "CALCULATED" | "PAYABLE" | "PAID" | "PRIOR_SYSTEM";

/** The payout that paid a commission for the first time. Only the Tripper it was paid to ever receives it. */
export interface TripperPayoutInfo {
  /** ISO date the admin paid the Tripper. */
  date: string;
  method: "STRIPE" | "MERCURY";
  /** The Stripe or Mercury reference of the transfer. */
  reference: string;
}

/** Why a known commission is 0. `SAME_AS_LANDING` is folded into `alsoLinked` and never sent. */
export type TripperCommissionReason = "BUYER" | "NO_BASE";

interface TripperCommissionEntryBase {
  bookingId: string;
  /** ISO date the booking was paid. */
  paidAt: string;
}

/** What every role entry adds to the base: whether the trip was cancelled. */
interface RoleEntryBase extends TripperCommissionEntryBase {
  /** The trip was cancelled: a calculated commission will never become payable. */
  tripCancelled: boolean;
  /** Null until the commission is paid (state PAID). */
  payout: TripperPayoutInfo | null;
  /** Net USD paid out so far for this commission, deductions included. Null until it is paid. */
  paidUsd: number | null;
  /**
   * Signed USD still to settle after a payout, because the commission changed since (e.g. a refund).
   * Negative is a deduction from the next payout. Null when nothing is outstanding.
   */
  adjustmentUsd: number | null;
}

/** What the Landing Tripper sees. Every amount is null while the state is PENDING_CALCULATION. */
export interface LandingCommissionEntry extends RoleEntryBase {
  view: "LANDING";
  state: Exclude<TripperCommissionState, "PRIOR_SYSTEM">;
  /** Fraction (0.15 = 15%). */
  rate: number;
  reason: TripperCommissionReason | null;
  /** The same Tripper is also the Linked Tripper: the 2% is not added on top of the 15%. */
  alsoLinked: boolean;
  amountChargedUsd: number | null;
  refundsUsd: number | null;
  passedOnTaxesUsd: number | null;
  costs: {
    transportationUsd: number | null;
    hotelUsd: number | null;
    activitiesUsd: number | null;
    extrasUsd: number | null;
  };
  stripeFeeUsd: number | null;
  marginUsd: number | null;
  commissionUsd: number | null;
}

/** What the Linked Tripper sees: no margin and no costs. */
export interface LinkedCommissionEntry extends RoleEntryBase {
  view: "LINKED";
  state: Exclude<TripperCommissionState, "PRIOR_SYSTEM">;
  /** Fraction (0.02 = 2%). */
  rate: number;
  reason: TripperCommissionReason | null;
  netSalesUsd: number | null;
  commissionUsd: number | null;
}

/**
 * What the Landing Tripper's referrer sees: the margin, the rate and their commission.
 * No costs, no net sales, no amount charged, no other names.
 */
export interface ReferrerCommissionEntry extends RoleEntryBase {
  view: "REFERRER";
  state: Exclude<TripperCommissionState, "PRIOR_SYSTEM">;
  /** Fraction of margin, frozen when the booking was paid. */
  rate: number;
  reason: TripperCommissionReason | null;
  marginUsd: number | null;
  commissionUsd: number | null;
}

/** A booking paid before the new system: no amount, no snapshot. */
export interface PriorSystemEntry extends TripperCommissionEntryBase {
  view: "PRIOR_SYSTEM";
  state: "PRIOR_SYSTEM";
}

export type TripperCommissionEntry =
  | LandingCommissionEntry
  | LinkedCommissionEntry
  | ReferrerCommissionEntry
  | PriorSystemEntry;

/** Sum of known commissions per state, USD. Paid is its own figure and is never added to payable. */
export interface TripperCommissionTotals {
  /** Calculated, but the trip is not completed yet: not payable. */
  calculatedUsd: number;
  /** Still to be paid: payable commissions plus adjustments in the Tripper's favor. */
  payableUsd: number;
  /** Net USD already paid out, deductions included. */
  paidUsd: number;
  /** USD that will be deducted from the next payout (a refund after payout), as a positive number. */
  outstandingDeductionUsd: number;
}

export interface TripperCommissions {
  entries: TripperCommissionEntry[];
  /** Bookings that show no amount, counted by why. */
  counts: { pendingCalculation: number; priorSystem: number };
  totals: TripperCommissionTotals;
}

/** Optional tripper fields on session (JWT / updateSession) or extended user view. */
export interface TripperSessionExtras {
  availableTypes?: string[];
  bio?: string;
  commission?: number;
  destinations?: string[];
  heroImage?: string;
  /** Pre-crop original hero upload, retained for lossless re-crop via the image editor modal. */
  heroImageOriginal?: string | null;
  isActive?: boolean;
  location?: string;
  nickname?: string;
  socialLinks?: SocialLink[];
  tierLevel?: string;
  tripperSlug?: string;
}

/** Editable form shape for the Tripper Settings page identity/profile cards. */
export interface TripperSettingsFormState {
  name: string;
  nickname: string;
  email: string;
  bio: string;
  heroImage: string;
  /** Pre-crop original hero upload, retained for lossless re-crop via the image editor modal. */
  heroImageOriginal: string | null;
  isActive: boolean;
  location: string;
  tierLevel: string;
  destinations: string[];
  tripperSlug: string;
  /** Fraction 0–1 (e.g. 0.15 means 15%). Admin-set, read-only in the UI. */
  commission: number;
  availableTypes: string[];
  socialLinks: SocialLink[];
}

/** Stats shown on the Tripper Settings Hero card. */
export interface TripperSettingsStats {
  totalExperiences: number;
  totalBookings: number;
  averageRating: number;
  totalReviews: number;
}

export interface TripperOwnExperienceListItem {
  id: string;
  isActive: boolean;
  status: ExperienceStatus;
  level: string;
  maxNights: number;
  maxPax: number;
  minNights: number;
  minPax: number;
  teaser: string;
  title: string;
  type: string[];
}

/**
 * Public fields returned by listing queries (grids, home, GET /api/trippers).
 * `tripperSlug` is narrowed to `string` — `getAllTrippers` already filters
 * `tripperSlug: { not: null }` at the DB level and drops any null-slug row
 * from the mapped result, so every listed Tripper is guaranteed to carry
 * one. No downstream consumer needs a name-derived fallback.
 */
export interface TripperListItem {
  id: string;
  name: string;
  tripperSlug: string;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  commission: number | null;
  travelerType: string | null;
}

// Tripper Profile from Database
export interface TripperProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  tripperSlug: string;
  commission: number;
  availableTypes: string[];
  interests: string[];
  bio: string | null;
  heroImage: string | null;
  /** Pre-crop original hero upload, retained for lossless re-crop via the image editor modal. */
  heroImageOriginal: string | null;
  isActive: boolean;
  location: string | null;
  tierLevel: string | null;
  destinations: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Discriminated result from getTripperBySlug.
 * - not_found: no User row matches the slug
 * - inactive: User exists but isActive is false
 * - active: User is active and profile is ready to render
 */
export type TripperBySlugResult =
  | { status: "not_found" }
  | { status: "inactive"; name: string }
  | { status: "ok"; tripper: TripperProfile };

// Featured Trip from Database
export interface FeaturedTrip {
  id: string;
  title: string | null;
  teaser: string | null;
  description: string | null;
  heroImage: string | null;
  type: string;
  level: string;
  highlights: string[];
  tags: string[];
  likes: number;
  nights: number;
  pax: number;
  country: string;
  city: string;
  displayPrice: string;
  ownerId: string | null;
  ownerType: OwnerType;
  isFeatured: boolean;
  isTemplate: boolean;
}

// Simplified Featured Trip for UI
export interface FeaturedTripCard {
  id: string;
  title: string;
  teaser: string;
  heroImage: string;
  type: TravellerType;
  level: TierLevel;
  highlights: string[];
  tags: string[];
  likes: number;
  nights: number;
  pax: number;
  displayPrice: string;
}

// Tripper data for TripperPlanner component
export interface TripperPlannerData {
  tripper: {
    id: string;
    name: string;
    slug: string;
    commission: number;
    availableTypes: TravellerType[];
  };
  featuredTrips: FeaturedTripCard[];
}

// Trip Like
export interface TripLike {
  id: string;
  tripId: string;
  userId: string;
  createdAt: Date;
}

// Tripper Dashboard
export interface TripperDashboardStats {
  totalBookings: number;
  /** Sum of the Tripper's commissions that are payable now, USD. */
  payableCommissionUsd: number;
  averageRating: number;
  activeExperiences: number;
  totalClients: number;
  /** Percentage value, 0–100 (e.g. 12.5 means 12.5%). */
  conversionRate: number;
}

export interface RecentBooking {
  id: string;
  clientName: string;
  clientEmail: string;
  experienceName: string;
  experienceId?: string;
  date: string;
  amount: number;
  status: "confirmed" | "revealed" | "completed" | "pending" | "cancelled";
  paymentStatus:
    | "APPROVED"
    | "COMPLETED"
    | "PENDING"
    | "FAILED"
    | "REJECTED"
    | "CANCELLED";
  /** Stored excuse key; null for trips booked before the excuse step. */
  excuseKey: string | null;
  refineDetails: string[];
  /** Traveler type (solo/couple/...); for XSED trips this is the stored level. */
  travelerType: string;
}

// ─── Experience Types ─────────────────────────────────────────────────────────

export interface ExperienceHotel {
  name: string;
  stars?: number;
  location?: string;
  checkIn?: string;
  checkOut?: string;
}

export interface ExperienceActivity {
  name: string;
  duration?: string;
  description?: string;
}

export interface ExperienceItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface ExperienceFormData {
  // Identity
  type: string;
  level: string;
  title: string;
  status: string;

  // Display
  teaser: string;
  description: string;
  heroImage: string;

  // Destination
  destinationCountry: string;
  destinationCity: string;
  excuseKey: string[];

  // Capacity
  minNights: number;
  maxNights: number;
  minPax: number;
  maxPax: number;

  // Pricing
  basePrice: number;
  displayPrice: string;

  // Matching (mirrors TripRequest filters)
  accommodationType: string;
  transport: string;
  climate: string;
  maxTravelTime: string;
  departPref: string;
  arrivePref: string;

  // Content
  hotels: ExperienceHotel[];
  activities: ExperienceActivity[];
  itinerary: ExperienceItineraryDay[];
  inclusions: string[];
  exclusions: string[];

  // Discovery
  tags: string[];
  highlights: string[];

  // Visibility
  isActive: boolean;
  isFeatured: boolean;

  // XSED Drop fields
  titleInternal?: string | null;
  slug?: string | null;
  tripDate?: string | null;
  revealAt?: string | null;
  minSpots?: number | null;
  maxSpots?: number | null;
  currency?: string;
  cancellationPolicy?: string | null;
  weatherPolicy?: string | null;
  accessibilityNotes?: string | null;
  safetyNotes?: string | null;
  revealCopy?: string | null;
  preRevealCopy?: string | null;
  packingHints?: string | null;
  whatsappMessageTemplate?: string | null;
  adminNotes?: string | null;
  supplierNotes?: string | null;
}

// ─── Experience status union (mirrors Prisma enum) ────────────────────────────

export type ExperienceStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "PENDING_TRIPPER_REVIEW"
  | "ACTIVE"
  | "INACTIVE"
  | "ARCHIVED";

// ─── New experience form draft ────────────────────────────────────────────────

export interface ItineraryDayEntry {
  title: string;
  description: string;
  image: string | null;
}

export type DurationUnit = "min" | "hr" | "day";

export interface DurationValue {
  value: number;
  unit: DurationUnit;
}

export interface ActivityEntry {
  name: string;
  durationRhythm: DurationValue | null;
  description: string;
  risks: string;
  image: string | null;
}

export interface AccommodationEntry {
  hotelName: string;
  hotelStars: string;
  hotelLocation: string;
  hotelDays: string;
  hotelLink: string;
  referredLink: string;
}

export interface ExperienceClassification {
  type?: string | string[] | null;
  level?: string | null;
}

export interface ExperienceFormDraft {
  // About
  status: ExperienceStatus;
  title: string;
  type: string[];
  level: string;
  teaser: string;
  description: string;
  heroImage: string;
  tags: string[];
  // Destination
  destinationCountry: string;
  destinationCity: string;
  excuseKey: string[];
  climate: string;
  // Capacity
  minPax: number;
  maxPax: number;
  minNights: number;
  maxNights: number;
  // Pricing — admin-set on approval, read-only for tripper
  pricingByType?: Record<string, number> | null;
  reviewNote?: string | null;
  tripperNote?: string | null;
  estimatedCost: string;
  season: string[];
  // Logistics
  transport: string;
  travelTime: string;
  maxTravelTime: string;
  departPref: string;
  arrivePref: string;
  accommodationType: string;
  accommodations: AccommodationEntry[];
  // Activities & itinerary
  activities: ActivityEntry[];
  itinerary: ItineraryDayEntry[];
  inclusions: string[];
  exclusions: string[];
  createBlogPost: boolean;
}

export type ExperienceFormDraftOnChange = <K extends keyof ExperienceFormDraft>(
  key: K,
  value: ExperienceFormDraft[K],
) => void;

/**
 * Extra scalar fields read directly off an Experience row for the admin
 * RANDOMTRIP edit page — `findFirst` is cast through `any` there (sidesteps
 * Prisma's generated select-narrowing), so these are re-annotated by hand.
 */
export interface ExperienceRandomtripEditFields {
  pricingByType: Record<string, number> | null;
  reviewNote: string | null;
  tripperNote: string | null;
  source: "TRIPPER" | "RANDOMTRIP";
}

export interface ExperienceListItem {
  id: string;
  title: string;
  type: string[];
  level: string | null;
  status: ExperienceStatus;
  isActive: boolean;
  pricingByType?: Record<string, number> | null;
  reviewNote?: string | null;
  destinationCountry: string;
  destinationCity: string;
  minNights: number;
  maxNights: number;
  minPax: number;
  maxPax: number;
  createdAt: string;
  updatedAt: string;
  /** False once the experience has bookings or is in review — see lib/experiences/deletion. */
  canDelete: boolean;
  // Review copy fields
  isReviewCopy?: boolean;
  parentId?: string | null;
  changedFields?: string[];
  reviewLockedBy?: string | null;
}

// ─── Attribution-aware carousel card (tripper-attribution PR3) ───────────────

/**
 * `TravelerTypeCardData` flagged with whether the attributed tripper offers
 * this type. `filterCarouselCards` (`@/lib/utils/traveler-card`) always
 * returns one of these per input card — it never drops a card from the list
 * (design "traveler-card.ts — flag, do not drop").
 */
export interface CarouselCard extends TravelerTypeCardData {
  availableFromTripper: boolean;
}

// ─── Journey-page tripper attribution state (tripper-attribution PR3) ────────

/** Branding + allowed types/levels/overrides for a tripper's curated journey. */
export interface TripperJourneyContext {
  name: string;
  avatarUrl: string | null;
  location: string | null;
  allowedTypes: string[];
  /** Badge signal only (nothing is hidden on it) — which levels of an offered type the tripper actually has ACTIVE content for. */
  allowedLevelsByType: Record<string, string[]>;
  priceOverrides: TripperPriceOverrides | null;
}

/**
 * Explicit tri-state so "no tripper attributed" (`none`) can never be
 * confused with "tripper unavailable" (`unavailable`, e.g. deactivated or
 * deleted) — a nullable `TripperJourneyContext | null` could not distinguish
 * the two. Resolved server-side (see `journey/page.tsx`) from the
 * `grt_tripper` cookie, not from a client-read `?tripper=` query param.
 */
export type TripperContextState =
  | { status: "none" }
  | { status: "ok"; context: TripperJourneyContext }
  | { status: "unavailable"; name?: string };

// ─── Tripper profile editor (Tripper OS · Mi perfil) ─────────────────────────

/** Review lifecycle of a Tripper profile: draft → in review → approved, or back with changes requested. */
export type TripperProfileStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED";

/** The six editor steps, in order. */
export type TripperProfileStepId =
  | "identity"
  | "perspective"
  | "travelerTypes"
  | "atlas"
  | "media"
  | "stories";

/** Traveler types a Tripper can present on the profile (SOLUM, BOND, CREW). */
export type TripperProfileTravelerType = "solo" | "couple" | "group";

/** Affinity theme keys; labels live in the dictionary under `tripperProfileEditor.perspective.affinityOptions`. */
export type TripperProfileAffinity =
  | "backRoads"
  | "localTables"
  | "slowTravel"
  | "natureMountains"
  | "designCulture"
  | "cityLife"
  | "seaCoast"
  | "outdoorAdventure"
  | "wellnessPause"
  | "travelPhotography"
  | "winesWineries"
  | "localEncounters"
  | "historyTradition"
  | "responsibleTravel"
  | "musicFestivals"
  | "roadTrips"
  | "hikesTrails";

export interface TripperProfileIdentity {
  city: string;
  /** Accessible description of the cover image (not rendered as a title). */
  coverAlt: string;
  coverCaption: string;
  coverUrl: string;
  /** ISO 3166-1 alpha-2 code of the country of residence. */
  countryCode: string;
  headline: string;
  name: string;
  portraitUrl: string;
  slug: string;
}

export interface TripperProfileBio {
  affinities: TripperProfileAffinity[];
  body: string;
  lead: string;
  /** Anecdote or ritual shown inside the "a bit more about me" disclosure. */
  more: string;
  title: string;
}

export interface TripperProfileTravelerTypeCard {
  enabled: boolean;
  imageUrl: string;
  text: string;
}

export interface TripperProfilePlace {
  /** Optional town/city; a place can be a whole country. */
  city?: string;
  /** Map pin; absent until places come from a geo catalog with coordinates. */
  coordinates?: { lat: number; lng: number };
  /** ISO 3166-1 alpha-2 code. */
  countryCode: string;
  id: string;
  /** Knows the place in depth (local knowledge), not just visited it. */
  isLocalExpert: boolean;
  /** Related published blog post id; empty until the Tripper has stories. */
  storyId?: string;
}

export type TripperProfileMediaProvider = "youtube" | "instagram" | "tiktok" | "upload";

export interface TripperProfileMediaItem {
  id: string;
  isVisible: boolean;
  posterUrl: string;
  provider: TripperProfileMediaProvider;
  title: string;
  /** Public post URL, or the uploaded file URL when provider is "upload". */
  url: string;
}

export interface TripperProfileGalleryItem {
  /** Caption, also used as the accessible description. */
  caption: string;
  id: string;
  kind: "photo" | "video";
  url: string;
}

export interface TripperProfileMedia {
  gallery: TripperProfileGalleryItem[];
  items: TripperProfileMediaItem[];
  linkedinUrl: string;
  websiteUrl: string;
}

/** Full editable profile content (the draft the Tripper submits for review). */
export interface TripperProfileDraft {
  bio: TripperProfileBio;
  featuredStoryIds: string[];
  identity: TripperProfileIdentity;
  media: TripperProfileMedia;
  places: TripperProfilePlace[];
  travelerTypes: Record<TripperProfileTravelerType, TripperProfileTravelerTypeCard>;
}

/** A published blog post the Tripper can feature or link to an atlas place. */
export interface TripperProfileStoryOption {
  /** Byline when the story isn't the Tripper's own (editorial fallback). */
  author?: string;
  category: string;
  href: string;
  id: string;
  imageUrl: string;
  /** Estimated reading time, in minutes. */
  minutes?: number;
  title: string;
}

/** Per-step completion used by the step nav and the essentials counter. */
export interface TripperProfileStepProgress {
  /** Required step whose essentials are filled, or optional step with content. */
  complete: boolean;
  essential: boolean;
  id: TripperProfileStepId;
}

/** Who wrote the stories shown on the public profile. */
export type TripperProfileStorySource = "tripper" | "editorial";

/** Places sharing a country, for the public atlas list. */
export interface TripperProfileCountryGroup {
  countryCode: string;
  places: TripperProfilePlace[];
}

/** State of one referred traveler from their referrer's point of view. */
export type ReferredTravelerState =
  | "available"
  | "pending"
  | "approved"
  | "rejected";

/** Only what a Tripper needs to recognise the person: no email, phone, trips or amounts. */
export interface ReferredTraveler {
  id: string;
  name: string | null;
  state: ReferredTravelerState;
}

/** A proposal an admin still has to act on. */
export interface AdminProposalRow {
  id: string;
  /** APPROVED rows appear only while their invitation email has not gone out. */
  status: "PENDING" | "APPROVED";
  /** ISO-8601 */
  createdAt: string;
  user: { id: string; name: string | null; email: string };
  proposer: { id: string; name: string | null } | null;
}
