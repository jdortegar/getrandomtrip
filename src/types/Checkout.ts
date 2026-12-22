export interface CheckoutFormFields {
  city: string;
  country: string;
  idDocument: string;
  name: string;
  phone: string;
  state: string;
  street: string;
  zipCode: string;
}

/** Trip from API (GET /api/trips list item). */
export interface CheckoutTripFromApi {
  id: string;
  type: string;
  level: string;
  /** Server-resolved base price per person (USD), pre-pax-multiplier — prefers a tripper override, falls back to the global catalog. */
  basePriceUsd: number;
  originCountry: string;
  originCity: string;
  startDate: string | null;
  /** IANA zone the start date is interpreted in; null on legacy trips (Buenos Aires). */
  departureTimeZone?: string | null;
  endDate: string | null;
  nights: number;
  pax: number;
  paxDetails?: unknown;
  transport: string;
  /** Ranked transport ids, favorite first; empty means no preference. */
  transportPreferences?: string[];
  climate: string;
  maxTravelTime: string;
  departPref: string;
  arrivePref: string;
  accommodationType?: string;
  avoidDestinations: string[];
  /** Selected excuse key (null on legacy trips or when the step does not apply). */
  excuseKey?: string | null;
  /** Selected refine-detail option keys of the excuse. */
  refineDetails?: string[];
  addons: Array<{ id: string; qty: number }> | null;
  status: string;
  updatedAt: string;
}

/** Trip fields that drive the read-only trip detail rows shown at checkout. */
export interface TripDetailRowsTrip {
  type: string;
  /** Checkout level (XSED keeps the traveler type here). */
  level: string;
  /** Level as stored on the trip, when checkout normalized it (XSED party repair). */
  storedLevel?: string;
  excuseKey?: string | null;
  refineDetails?: string[];
  /** Calendar `YYYY-MM-DD`. */
  startDate?: string | null;
  nights: number;
  originCity?: string | null;
  originCountry?: string | null;
  transport?: string | null;
  transportPreferences?: string[];
  departPref?: string | null;
  arrivePref?: string | null;
  maxTravelTime?: string | null;
  climate?: string | null;
  accommodationType?: string | null;
  avoidDestinations?: string[];
  addons?: Array<{ id: string; qty: number }> | null;
}
