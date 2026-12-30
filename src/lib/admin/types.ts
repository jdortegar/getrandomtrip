import type { CommissionRole } from "@/lib/constants/COMMISSION_ROLES";
import type { PayoutLineKind } from "@/lib/constants/PAYOUT_LINE_KINDS";
import type { TripRequestStatus } from "./trip-status";

export type { TripRequestStatus };

export type StatusFilterValue = TripRequestStatus | "ALL";

/** An experience an admin can assign to a trip, with what the reveal preview shows. */
export interface AssignableExperience {
  destinationCity: string;
  destinationCountry: string;
  heroImage: string | null;
  id: string;
  teaser: string;
  title: string;
}

export interface AdminTripExperience {
  excuseKey: string[];
  id: string;
  level: string | null;
  title: string;
  type: string[];
}

export interface AdminTripPayment {
  amount: number;
  currency: string;
  paidAt: string | null;
  status: string;
}

export interface AdminTripUser {
  email: string;
  id: string;
  locale: string | null;
  name: string;
}

export interface AdminTripRequest {
  accommodationType: string;
  actualDestination: string | null;
  addons: unknown;
  arrivePref: string;
  /** Persisted exclusions; absent/null means unavailable, not necessarily empty. */
  avoidDestinations?: string[] | null;
  climate: string;
  completedAt: string | null;
  createdAt: string;
  customerFeedback: string | null;
  customerRating: number | null;
  departPref: string;
  destinationRevealedAt: string | null;
  endDate: string | null;
  /** Selected excuse key from the traveler type's catalog; null on legacy trips. */
  excuseKey: string | null;
  experienceId: string | null;
  from: string;
  id: string;
  level: string;
  maxTravelTime: string;
  nights: number;
  originCity: string;
  originCountry: string;
  /** The destination fields are only sent by `GET /api/admin/trip-requests/[id]`. */
  experience: (AdminTripExperience & Partial<AssignableExperience>) | null;
  pax: number;
  paxDetails: unknown;
  payment: AdminTripPayment | null;
  /** Selected refine-detail option keys of the excuse. */
  refineDetails: string[];
  startDate: string | null;
  /** IANA zone the start date is interpreted in; null on legacy trips (Buenos Aires). */
  departureTimeZone?: string | null;
  status: TripRequestStatus;
  transport: string;
  /** Ranked transport ids, favorite first; empty means no preference. */
  transportPreferences?: string[];
  tripperId: string | null;
  tripPhotos: unknown;
  type: string;
  updatedAt: string;
  user: AdminTripUser;
}

export interface AdminExperienceOwner {
  email: string;
  id: string;
  name: string;
}

export interface AdminExperience {
  createdAt: string;
  id: string;
  isActive: boolean;
  isFeatured: boolean;
  owner: AdminExperienceOwner;
  status: string;
  source: "TRIPPER" | "RANDOMTRIP";
  title: string;
  type: string[];
  level: string | null;
  destinationCountry: string;
  destinationCity: string;
  teaser: string;
  description: string;
  heroImage: string;
  minPax: number;
  maxPax: number;
  minNights: number;
  maxNights: number;
  pricingByType: Record<string, number> | null;
  reviewNote: string | null;
  updatedAt: string;
  /** False once the experience has bookings or is in review — see lib/experiences/deletion. */
  canDelete: boolean;
  // Review copy fields
  isReviewCopy?: boolean;
  parentId?: string | null;
  changedFields?: string[];
  reviewLockedBy?: string | null;
}

export interface AdminBlogAuthor {
  email: string;
  id: string;
  name: string;
}

export interface AdminBlog {
  id: string;
  title: string;
  slug: string | null;
  subtitle: string | null;
  tagline: string | null;
  coverUrl: string | null;
  status: string;
  format: string;
  source: "TRIPPER" | "RANDOMTRIP";
  tags: string[];
  travelType: string[];
  excuseKey: string[];
  /** One of EXPERIENCE_LEVELS' values (src/lib/constants/packages.ts), or null for none. */
  level: string | null;
  author: AdminBlogAuthor;
  reviewNote: string | null;
  tripperNote: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  // Review copy fields
  isReviewCopy?: boolean;
  parentId?: string | null;
  changedFields?: string[];
  reviewLockedBy?: string | null;
}

export interface AdminPayment {
  amount: number;
  createdAt: string;
  currency: string;
  id: string;
  provider: string;
  status: string;
  tripRequestId: string;
  user: AdminTripUser;
}

export interface AdminReview {
  content: string;
  createdAt: string;
  destination: string;
  id: string;
  isApproved: boolean;
  isPublic: boolean;
  rating: number;
  title: string;
  tripRequestId: string | null;
  tripperName: string | null;
  user: AdminTripUser;
}

export interface AdminWaitlistEntry {
  alreadyMember: boolean;
  createdAt: string;
  email: string;
  id: string;
  inviteStatus?: "invited" | "expired" | null;
  lastName: string | null;
  name: string | null;
}

export interface AdminXsedNotificationEntry {
  createdAt: string;
  email: string;
  id: string;
  locale: string | null;
}

export interface AdminXsedBenefit {
  id: string;
  type: "ACCOMMODATION" | "DINNER" | "ACTIVITY";
  sortOrder: number;
  name: string | null;
  providerName: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  googleMapsUrl: string | null;
  customerVisibleNotes: string | null;
  internalNotes: string | null;
  confirmationStatus: "PENDING" | "CONFIRMED" | "CANCELLED";
  reservationCode: string | null;
  photos: {
    id: string;
    url: string;
    altText: string | null;
    sortOrder: number;
  }[];
}

export interface AdminXsedExperience {
  id: string;
  slug: string | null;
  status: string;
  titleInternal: string | null;
  teaser: string;
  heroImage: string;
  destinationCity: string;
  destinationCountry: string;
  tripDate: string | null;
  revealAt: string | null;
  basePrice: number;
  currency: string;
  maxSpots: number | null;
  minSpots: number | null;
  inclusions: unknown;
  exclusions: unknown;
  hotels: unknown;
  activities: unknown;
  cancellationPolicy: string | null;
  weatherPolicy: string | null;
  accessibilityNotes: string | null;
  safetyNotes: string | null;
  revealCopy: string | null;
  preRevealCopy: string | null;
  packingHints: string | null;
  whatsappMessageTemplate: string | null;
  adminNotes: string | null;
  supplierNotes: string | null;
  /** Confirmed bookings count. */
  soldCount: number;
  createdAt: string;
  updatedAt: string;
}

/** A Tripper frozen on a paid booking. Admin-only; never sent to travelers or Trippers. */
export interface AdminFrozenTripper {
  /** Null once the Tripper's account was deleted; name and slug stay readable. */
  id: string | null;
  name: string | null;
  slug: string | null;
  /** Fraction (0.15 = 15%) in force when the booking was paid. */
  rate: number;
}

export type AdminStripeFeeStatus = "PENDING" | "SETTLED" | "UNSUPPORTED_CURRENCY";

/** What the booking froze when it was paid. Absent on bookings paid before the commission system. */
export interface AdminCommissionFreeze {
  frozenAt: string;
  landing: AdminFrozenTripper | null;
  linked: AdminFrozenTripper | null;
  /** The Landing Tripper's referrer. Null when none, and on snapshots frozen before referrers existed. */
  referrer: AdminFrozenTripper | null;
  stripeFee: {
    status: AdminStripeFeeStatus;
    /** USD. Null until known, or when Stripe settled in another currency. */
    amountUsd: number | null;
  };
  /** Set when an admin created this record by hand for a booking paid before the system; null when frozen at payment. */
  manual: { at: string; byName: string | null } | null;
  /** A hand-made record whose Stripe refund total was not confirmed yet. */
  refundsUnconfirmed: boolean;
}

/** Admin-entered costs of a paid booking. A null amount is "not entered", which is not 0. All USD. */
export interface AdminBookingCosts {
  passedOnTaxesUsd: number | null;
  transportationUsd: number | null;
  hotelUsd: number | null;
  activitiesUsd: number | null;
  extrasUsd: number | null;
  internalNotes: string | null;
  final: boolean;
  finalizedAt: string | null;
  finalizedByName: string | null;
}

export interface AdminCommissionBeneficiary {
  role: CommissionRole;
  tripperName: string | null;
  /** Fraction (0.15 = 15%). */
  rate: number;
  baseKind: "MARGIN" | "NET_SALES";
  /** USD. Null while pending calculation. */
  baseUsd: number | null;
  /** USD. Null while pending calculation. */
  amountUsd: number | null;
  state: "PENDING_CALCULATION" | "CALCULATED" | "PAYABLE";
  reason: "BUYER" | "SAME_AS_LANDING" | "NO_BASE" | null;
}

/** Costs and computed commissions of a booking. Admin-only: never sent to travelers or Trippers. */
export interface AdminBookingCommission {
  costs: AdminBookingCosts;
  state: "PENDING_CALCULATION" | "CALCULATED" | "PAYABLE";
  /** USD actually collected (for split payments: shares, top-ups and remainders). */
  amountChargedUsd: number;
  refundsUsd: number;
  /** A payment is marked refunded but no refunded amount was recorded. */
  refundNotRecorded: boolean;
  netSalesUsd: number | null;
  marginUsd: number | null;
  stripeFee: {
    status: AdminStripeFeeStatus;
    /** USD from Stripe. Null until known or when Stripe settled in another currency. */
    amountUsd: number | null;
    /** USD typed by an admin; only meaningful when Stripe settled in another currency. */
    manualUsd: number | null;
  };
  beneficiaries: AdminCommissionBeneficiary[];
  /** At least one commission of this booking was paid out: its costs and hand-set Landing Tripper can no longer change. */
  commissionPaid: boolean;
}

// Commission payouts (admin only). Money is whole USD cents; a payout only records a transfer made outside the app.

export type AdminPayoutRole = CommissionRole;
export type AdminPayoutMethod = "STRIPE" | "MERCURY";
export type AdminPayoutLineKind = PayoutLineKind;

export interface AdminPayoutTripperRow {
  tripperId: string;
  name: string;
  /** Payable commissions plus adjustments in the Tripper's favor. */
  payableCents: number;
  /** Outstanding deductions, as a positive number. */
  deductionsCents: number;
  /** payable - deductions. Only above 0 can be paid. */
  balanceCents: number;
  /** Net of every payout recorded so far. */
  paidCents: number;
  payoutCount: number;
  lastPayoutDate: string | null;
}

export interface AdminPayoutsOverview {
  trippers: AdminPayoutTripperRow[];
  /** Payable commissions whose Tripper account was deleted: there is nobody to pay. */
  noAccount: { count: number; totalCents: number };
}

export interface AdminPayoutLine {
  tripRequestId: string;
  role: AdminPayoutRole;
  kind: AdminPayoutLineKind;
  /** TripRequest status now. */
  tripStatus: string;
  /** Fraction (0.15 = 15%). */
  rate: number;
  /** The commission today. */
  commissionCents: number;
  /** Net of what earlier payouts recorded for it. */
  paidCents: number;
  /** Signed: what this payout adds (negative for a deduction). */
  owedCents: number;
  /** Deductions cannot be left out. */
  required: boolean;
}

export interface AdminPayoutRecord {
  id: string;
  sequence: number;
  payoutDate: string;
  method: AdminPayoutMethod;
  reference: string;
  totalCents: number;
  recordedByName: string | null;
  createdAt: string;
  items: { tripRequestId: string; role: AdminPayoutRole; amountCents: number }[];
}

export interface AdminTripperPayouts {
  tripper: { id: string; name: string; email: string };
  payableCents: number;
  deductionsCents: number;
  balanceCents: number;
  lines: AdminPayoutLine[];
  payouts: AdminPayoutRecord[];
}
