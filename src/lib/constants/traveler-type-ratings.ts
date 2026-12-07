import type { TravelerTypeSlug } from "@/lib/data/traveler-types";

/**
 * Placeholder star ratings (out of 5) shown on the travel-type cards until
 * real review averages exist. Fixed per type so server and client render
 * the same value.
 */
export const TRAVELER_TYPE_RATINGS: Record<TravelerTypeSlug, string> = {
  couple: "4.8",
  solo: "4.7",
  family: "4.5",
  group: "4.6",
  honeymoon: "4.9",
  paws: "4.4",
};
