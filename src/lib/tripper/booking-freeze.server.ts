import type { Prisma } from "@prisma/client";
import { effectiveCommission, LINKED_TRIPPER_RATE } from "@/lib/tripper/commission";

/**
 * Freezes who earns on a booking and at what rate. Call it inside the same
 * transaction that confirms the booking, from every settlement path.
 *
 * Write-once: the row is keyed by trip and inserted with ON CONFLICT DO NOTHING,
 * so webhook replays, confirm-payment racing the webhook and later shares never
 * change it. The row's existence is what marks a booking as paid under the
 * Tripper commission system, even when both Trippers are none.
 *
 * Returns true only for the call that created the freeze. It computes no amount.
 */
export async function freezeBookingCommission(
  tx: Prisma.TransactionClient,
  tripRequestId: string,
  options: { free?: boolean } = {},
): Promise<boolean> {
  const trip = await tx.tripRequest.findUnique({
    where: { id: tripRequestId },
    select: { tripperId: true, user: { select: { referredByTripperId: true } } },
  });
  if (!trip) return false;

  const ids = [trip.tripperId, trip.user.referredByTripperId].filter((id): id is string => Boolean(id));
  const trippers = ids.length
    ? await tx.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, tripperSlug: true, commission: true },
      })
    : [];
  const landing = trippers.find((t) => t.id === trip.tripperId);
  const linked = trippers.find((t) => t.id === trip.user.referredByTripperId);

  const { count } = await tx.bookingCommissionSnapshot.createMany({
    data: [
      {
        tripRequestId,
        landingTripperId: landing?.id ?? null,
        landingTripperName: landing?.name ?? null,
        landingTripperSlug: landing?.tripperSlug ?? null,
        landingRate: landing ? effectiveCommission(landing.commission) : null,
        linkedTripperId: linked?.id ?? null,
        linkedTripperName: linked?.name ?? null,
        linkedTripperSlug: linked?.tripperSlug ?? null,
        linkedRate: linked ? LINKED_TRIPPER_RATE : null,
        // A free booking has no Stripe charge, so its fee is known to be 0.
        ...(options.free
          ? { stripeFeeUsd: 0, stripeFeeStatus: "SETTLED", stripeFeeCheckedAt: new Date() }
          : {}),
      },
    ],
    skipDuplicates: true,
  });
  return count === 1;
}
