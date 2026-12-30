import type { TripRequest } from "@prisma/client";
import { getCheckoutLevel } from "@/lib/helpers/checkout-party";
import { resolveBasePricePerPerson } from "@/lib/pricing/resolve-base-price";
import { pricingTripperId } from "@/lib/pricing/pricing-tripper";
import { loadTripperPriceOverrides } from "@/lib/pricing/tripper-price-overrides.server";
import type { TotalsAtPax } from "@/lib/payments/split-shares";
import { totalsAtPrice } from "@/lib/payments/trip-totals.server";

/** The server-side bill for a trip at a headcount, before any promo code. The
 * browser's total is never trusted: checkout quotes and the free confirmation
 * both price the trip through here. */
export async function computeTripBill(trip: TripRequest, pax: number) {
  const level = getCheckoutLevel(trip);
  const overrides = await loadTripperPriceOverrides(pricingTripperId(trip));
  const resolution = resolveBasePricePerPerson({
    levelId: level,
    overrides,
    travelerType: trip.type,
  });
  const totalsAt: TotalsAtPax = totalsAtPrice(trip, resolution.price);
  return { level, totalsAt, totals: totalsAt(pax) };
}
