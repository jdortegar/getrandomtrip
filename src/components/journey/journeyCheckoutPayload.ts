import { buildTripRequestPayloadFromSearchParams } from "@/lib/helpers/journey";

/**
 * Body the journey's Pagar sends to POST /api/trip-requests.
 *
 * `tripper` is always present: the current landing's slug, or explicit `null`
 * for "no landing now" so the server clears the draft's Landing Tripper.
 * Omitting the key would mean "do not touch the Tripper", which is what
 * the other callers of the endpoint (checkout, dashboard edits) do. XSED sends
 * its own `tripper` the same way.
 */
export function buildJourneyCheckoutPayload(
  searchParams: URLSearchParams,
  tripperSlug: string | undefined,
) {
  return {
    ...buildTripRequestPayloadFromSearchParams(searchParams),
    status: "SAVED" as const,
    tripper: tripperSlug || null,
  };
}
