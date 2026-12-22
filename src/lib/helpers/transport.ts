export function normalizeTransportId(
  raw: string | null | undefined,
): string | undefined {
  if (!raw) return undefined;
  return raw;
}

export const OWN_CAR_TRANSPORT = "own-car";

/** Stored when the traveler has no preference: any transport works. */
export const ANY_TRANSPORT = "any";

/** Transport modes a traveler can rank, in the order the cards are shown. */
export const TRANSPORT_IDS = ["bus", "train", "plane", "ship"] as const;

export interface TransportPreferenceLabels {
  anyLabel: string;
  optionLabels: Record<string, string>;
}

/** XSED includes no transport; a journey without a choice accepts any. */
export function resolveTripTransport(
  type: string | null | undefined,
  transport: string | null | undefined,
): string {
  return type === "xsed"
    ? OWN_CAR_TRANSPORT
    : normalizeTransportId(transport) || ANY_TRANSPORT;
}

/** Keeps known, non-repeated transport ids in the given order. */
export function sanitizeTransportPreferences(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const known = raw.filter((id): id is string =>
    (TRANSPORT_IDS as readonly unknown[]).includes(id),
  );
  return [...new Set(known)];
}

/**
 * The trip's ranking. Trips saved before rankings were stored only have
 * `transport`, which counts as a one-item ranking.
 */
export function getTripTransportPreferences(trip: {
  transport?: string | null;
  transportPreferences?: string[] | null;
}): string[] {
  const ranked = sanitizeTransportPreferences(trip.transportPreferences);
  if (ranked.length > 0) return ranked;
  const single = trip.transport === "avion" ? "plane" : trip.transport;
  return sanitizeTransportPreferences([single]);
}

/** "Any transport", "Train", or "1. Train · 2. Plane". */
export function formatTransportPreferences(
  ids: string[],
  labels: TransportPreferenceLabels,
): string {
  const names = ids.map((id) => labels.optionLabels[id] ?? id);
  if (names.length === 0) return labels.anyLabel;
  if (names.length === 1) return names[0];
  return names.map((name, index) => `${index + 1}. ${name}`).join(" · ");
}

/** Read-only transport text of a saved trip; XSED is always the own car. */
export function formatTripTransport(
  trip: {
    type?: string | null;
    transport?: string | null;
    transportPreferences?: string[] | null;
  },
  labels: TransportPreferenceLabels,
  ownCarLabel: string,
): string {
  return resolveTripTransport(trip.type, trip.transport) === OWN_CAR_TRANSPORT
    ? ownCarLabel
    : formatTransportPreferences(getTripTransportPreferences(trip), labels);
}

export function normalizeMaxTravelTimeKey(
  raw: string | null | undefined,
): string | undefined {
  if (!raw) return undefined;
  return raw;
}

export function normalizeJourneyFilterValue(
  raw: string | null | undefined,
): string | undefined {
  if (!raw) return undefined;
  return raw;
}

/**
 * Parses the `transportOrder` query value (comma-separated ids, favorite
 * first). Missing or empty means no preference.
 */
export function parseTransportOrderParam(
  raw: string | null | undefined,
): string[] {
  return sanitizeTransportPreferences(
    (raw ?? "").split(",").map((id) => id.trim()),
  );
}

/** `transportOrder` query value for a ranking; undefined removes the param. */
export function toTransportOrderParam(ids: string[]): string | undefined {
  return ids.length > 0 ? ids.join(",") : undefined;
}
