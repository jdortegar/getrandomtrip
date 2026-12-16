import type { Prisma } from "@prisma/client";

/**
 * Lock order for everything that touches a commission that may be paid out:
 * the Tripper rows first (`users`, FOR UPDATE, in id order), then the data.
 * A payout locks one Tripper; a write that must not race a payout (costs,
 * hand-set Landing Tripper) locks every Tripper of the booking the same way.
 * Because every writer takes the same locks in the same order, two of them
 * can wait on each other but never deadlock.
 */

/** Locks the given Tripper rows, in id order, until the transaction ends. Returns the ids that exist. */
export async function lockTrippers(
  tx: Prisma.TransactionClient,
  ids: (string | null | undefined)[],
): Promise<string[]> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string"))].sort();
  const found: string[] = [];
  for (const id of unique) {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "users" WHERE "id" = ${id} FOR UPDATE`;
    if (rows.length > 0) found.push(id);
  }
  return found;
}

/** Any commission of the booking was paid out: its costs and its hand-set Landing Tripper are frozen for good. */
export async function hasPayoutItems(tx: Prisma.TransactionClient, snapshotId: string): Promise<boolean> {
  return (await tx.commissionPayoutItem.count({ where: { snapshotId } })) > 0;
}
