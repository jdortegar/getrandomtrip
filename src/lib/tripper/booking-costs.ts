/**
 * Validation for the admin booking-costs endpoint. Pure and server-side: the
 * client form is a convenience, this is the check that counts.
 */

export const COST_FIELDS = [
  "passedOnTaxesUsd",
  "transportationUsd",
  "hotelUsd",
  "activitiesUsd",
  "extrasUsd",
] as const;
export type CostField = (typeof COST_FIELDS)[number];

/** Admin-typed Stripe fee for a booking Stripe settled in another currency. */
export const MANUAL_FEE_FIELD = "stripeFeeManualUsd";
const AMOUNT_FIELDS = [...COST_FIELDS, MANUAL_FEE_FIELD] as const;

export const NOTES_MAX_LENGTH = 5000;
const AMOUNT_MAX_USD = 100_000_000;

export type CostsAction = "save" | "finalize" | "reopen";

/** A sent key replaces the value, null clears it (empty), a missing key is left alone. */
export interface CostsPatch {
  passedOnTaxesUsd?: number | null;
  transportationUsd?: number | null;
  hotelUsd?: number | null;
  activitiesUsd?: number | null;
  extrasUsd?: number | null;
  stripeFeeManualUsd?: number | null;
  internalNotes?: string | null;
}

export type CostsRequestError = "invalid_amount" | "invalid_notes" | "invalid_action" | "invalid_body";

export type ParsedCostsRequest =
  | { ok: true; action: CostsAction; patch: CostsPatch }
  | { ok: false; errors: Record<string, CostsRequestError> };

/** Finite, non-negative, at most 2 decimals. JSON numbers only: strings are rejected. */
function isValidAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= AMOUNT_MAX_USD &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
  );
}

export function parseCostsRequest(body: unknown): ParsedCostsRequest {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: { body: "invalid_body" } };
  }
  const raw = body as Record<string, unknown>;
  const errors: Record<string, CostsRequestError> = {};
  const patch: CostsPatch = {};

  for (const field of AMOUNT_FIELDS) {
    if (!(field in raw)) continue;
    const value = raw[field];
    if (value === null) patch[field] = null;
    else if (isValidAmount(value)) patch[field] = value;
    else errors[field] = "invalid_amount";
  }

  if ("internalNotes" in raw) {
    const notes = raw.internalNotes;
    if (notes === null) patch.internalNotes = null;
    else if (typeof notes === "string" && notes.length <= NOTES_MAX_LENGTH) patch.internalNotes = notes.trim() || null;
    else errors.internalNotes = "invalid_notes";
  }

  let action: CostsAction = "save";
  if ("action" in raw && raw.action !== undefined) {
    if (raw.action === "save" || raw.action === "finalize" || raw.action === "reopen") action = raw.action;
    else errors.action = "invalid_action";
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, action, patch };
}

/**
 * Finalizing needs the passed-on taxes and the four costs entered, each one an
 * explicit amount (0 counts). Internal notes and the manual fee are optional.
 */
export function missingForFinalize(costs: Record<CostField, number | null>): CostField[] {
  return COST_FIELDS.filter((field) => costs[field] === null);
}
