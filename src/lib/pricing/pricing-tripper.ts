/**
 * The Tripper whose prices a trip is charged at. `null` for Randomtrip-owned
 * trips and for those sold at base price, which keep `tripperId` for credit.
 */
export function pricingTripperId(trip: {
  tripperId: string | null;
  usesBasePrice: boolean;
}): string | null {
  return trip.usesBasePrice ? null : trip.tripperId;
}
