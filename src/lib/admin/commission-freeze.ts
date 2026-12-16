import type { AdminCommissionFreeze, AdminFrozenTripper, AdminStripeFeeStatus } from "@/lib/admin/types";

interface FreezeRow {
  frozenAt: Date;
  landingTripperId: string | null;
  landingTripperName: string | null;
  landingTripperSlug: string | null;
  landingRate: number | null;
  linkedTripperId: string | null;
  linkedTripperName: string | null;
  linkedTripperSlug: string | null;
  linkedRate: number | null;
  stripeFeeUsd: number | null;
  stripeFeeStatus: string;
}

function frozenTripper(
  id: string | null,
  name: string | null,
  slug: string | null,
  rate: number | null,
): AdminFrozenTripper | null {
  // The rate is frozen with the Tripper, so a null rate means the role was none.
  return rate === null ? null : { id, name, slug, rate };
}

/** Admin-only projection of a booking's frozen Trippers, rates and Stripe fee. */
export function toAdminCommissionFreeze(row: FreezeRow): AdminCommissionFreeze {
  return {
    frozenAt: row.frozenAt.toISOString(),
    landing: frozenTripper(row.landingTripperId, row.landingTripperName, row.landingTripperSlug, row.landingRate),
    linked: frozenTripper(row.linkedTripperId, row.linkedTripperName, row.linkedTripperSlug, row.linkedRate),
    stripeFee: { status: row.stripeFeeStatus as AdminStripeFeeStatus, amountUsd: row.stripeFeeUsd },
  };
}
