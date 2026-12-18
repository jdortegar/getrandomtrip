import { Prisma } from "@prisma/client";
import { CHECKOUT_TRIP_STATUSES, RETRYABLE_PAYMENT_STATUSES } from "@/lib/helpers/checkout-trip";

/** Error message (and API error code) when a traveler tries to delete a trip that was paid. */
export const TRIP_PAID_ERROR = "trip_paid";

const isUnpaid = (status: string) => (RETRYABLE_PAYMENT_STATUSES as readonly string[]).includes(status);

/**
 * Throws {@link TRIP_PAID_ERROR} unless the trip never moved money. Deleting a
 * booked trip would also erase its payment record and the Trippers' commission.
 *
 * Call it inside the transaction that deletes the trip. The rows are locked
 * before they are read, so a payment being confirmed at the same time is either
 * seen here or waits for the delete. Refunded and in-progress payments count as
 * paid, and so does a booked trip with no payment row.
 */
export async function assertTripUnpaid(
  tx: Pick<Prisma.TransactionClient, "$queryRaw">,
  tripRequestId: string,
): Promise<void> {
  const [trip] = await tx.$queryRaw<{ status: string }[]>(
    Prisma.sql`SELECT "status"::text AS "status" FROM "trip_requests" WHERE "id"=${tripRequestId} FOR UPDATE`,
  );
  const payments = await tx.$queryRaw<{ id: string; status: string }[]>(
    Prisma.sql`SELECT "id", "status"::text AS "status" FROM "payments" WHERE "tripRequestId"=${tripRequestId} FOR UPDATE`,
  );
  const shares = payments.length
    ? await tx.$queryRaw<{ status: string }[]>(
        Prisma.sql`SELECT "status"::text AS "status" FROM "payment_shares" WHERE "paymentId"=${payments[0].id} ORDER BY "id" FOR UPDATE`,
      )
    : [];
  const open = trip && (CHECKOUT_TRIP_STATUSES.has(trip.status) || trip.status === "CANCELLED");
  if (!open || ![...payments, ...shares].every((row) => isUnpaid(row.status))) {
    throw new Error(TRIP_PAID_ERROR);
  }
}
