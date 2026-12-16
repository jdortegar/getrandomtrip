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
  /** Absent on rows read before referrers existed. */
  referrerTripperId?: string | null;
  referrerTripperName?: string | null;
  referrerTripperSlug?: string | null;
  referrerRate?: number | null;
  stripeFeeUsd: number | null;
  stripeFeeStatus: string;
  manualSetAt: Date | null;
  manualSetByName: string | null;
  refundsConfirmedAt: Date | null;
}

function frozenTripper(
  id: string | null | undefined,
  name: string | null | undefined,
  slug: string | null | undefined,
  rate: number | null | undefined,
): AdminFrozenTripper | null {
  // The rate is frozen with the Tripper, so a null rate means the role was none.
  return rate == null ? null : { id: id ?? null, name: name ?? null, slug: slug ?? null, rate };
}

/** Admin-only projection of a booking's frozen Trippers, rates and Stripe fee. */
export function toAdminCommissionFreeze(row: FreezeRow): AdminCommissionFreeze {
  return {
    frozenAt: row.frozenAt.toISOString(),
    landing: frozenTripper(row.landingTripperId, row.landingTripperName, row.landingTripperSlug, row.landingRate),
    linked: frozenTripper(row.linkedTripperId, row.linkedTripperName, row.linkedTripperSlug, row.linkedRate),
    referrer: frozenTripper(row.referrerTripperId, row.referrerTripperName, row.referrerTripperSlug, row.referrerRate),
    stripeFee: { status: row.stripeFeeStatus as AdminStripeFeeStatus, amountUsd: row.stripeFeeUsd },
    manual: row.manualSetAt ? { at: row.manualSetAt.toISOString(), byName: row.manualSetByName } : null,
    refundsUnconfirmed: row.manualSetAt !== null && row.refundsConfirmedAt === null,
  };
}
