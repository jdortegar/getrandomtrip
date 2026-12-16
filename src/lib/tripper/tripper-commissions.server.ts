import type { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  TripperCommissionEntry,
  TripperCommissions,
} from "@/types/tripper";
import { TRIP_SELECT } from "./commission-facts.server";
import { toTripperCommissionEntries } from "./tripper-commission-view";

/** Payment statuses the old (experience-owner) rule counted as earning. */
const PRIOR_SYSTEM_PAYMENT_STATUSES: PaymentStatus[] = [
  "APPROVED",
  "COMPLETED",
];

const SELECT = {
  ...TRIP_SELECT,
  id: true,
  payment: {
    select: { ...TRIP_SELECT.payment.select, paidAt: true, createdAt: true },
  },
  commissionSnapshot: {
    select: { ...TRIP_SELECT.commissionSnapshot.select, frozenAt: true },
  },
} satisfies Prisma.TripRequestSelect;

/**
 * A Tripper's commissions under the new rules, in a single query.
 *
 * Bookings come from the frozen snapshot (Landing, Linked or referrer Tripper). Owning the
 * assigned experience earns nothing now; bookings paid before the new system
 * (no snapshot) that the owner saw under the old rule stay listed, with no amount.
 * Amounts come from `calculateBookingCommission` via the shared facts, so they
 * match the admin page.
 */
export async function loadTripperCommissions(
  tripperId: string,
): Promise<TripperCommissions> {
  const trips = await prisma.tripRequest.findMany({
    where: {
      OR: [
        {
          commissionSnapshot: {
            OR: [
              { landingTripperId: tripperId },
              { linkedTripperId: tripperId },
              { referrerTripperId: tripperId },
            ],
          },
        },
        {
          commissionSnapshot: null,
          experience: { ownerId: tripperId },
          payment: { status: { in: PRIOR_SYSTEM_PAYMENT_STATUSES } },
        },
      ],
    },
    select: SELECT,
  });

  const dated: { paidAt: Date; entry: TripperCommissionEntry }[] = [];
  for (const trip of trips) {
    const paidAt =
      trip.payment?.paidAt ??
      trip.commissionSnapshot?.frozenAt ??
      trip.payment?.createdAt ??
      new Date(0);
    for (const entry of toTripperCommissionEntries({
      tripperId,
      bookingId: trip.id,
      paidAt,
      trip,
    })) {
      dated.push({ paidAt, entry });
    }
  }
  dated.sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());
  const entries = dated.map((d) => d.entry);

  const cents = { calculated: 0, payable: 0, paid: 0, deduction: 0 };
  const counts = { pendingCalculation: 0, priorSystem: 0 };
  for (const entry of entries) {
    if (entry.state === "PENDING_CALCULATION") counts.pendingCalculation += 1;
    if (entry.state === "PRIOR_SYSTEM") counts.priorSystem += 1;
    if (entry.view === "PRIOR_SYSTEM" || entry.commissionUsd === null) continue;
    const amount = Math.round(entry.commissionUsd * 100);
    if (entry.state === "PAYABLE") cents.payable += amount;
    else if (entry.state === "CALCULATED") cents.calculated += amount;
    else if (entry.state === "PAID") {
      cents.paid += Math.round((entry.paidUsd ?? 0) * 100);
      // What is still to settle after a payout: more owed to the Tripper is payable, less is a deduction.
      const adjustment = Math.round((entry.adjustmentUsd ?? 0) * 100);
      if (adjustment > 0) cents.payable += adjustment;
      else cents.deduction -= adjustment;
    }
  }
  return {
    entries,
    counts,
    totals: {
      calculatedUsd: cents.calculated / 100,
      payableUsd: cents.payable / 100,
      paidUsd: cents.paid / 100,
      outstandingDeductionUsd: cents.deduction / 100,
    },
  };
}
