import { prisma } from "@/lib/prisma";
import { isValidTripperSlug } from "@/lib/tripper/attribution";

export type TripperSlugIssue = "tripper_slug_invalid" | "tripper_slug_taken";

export const TRIPPER_SLUG_ISSUE_STATUS: Record<TripperSlugIssue, number> = {
  tripper_slug_invalid: 400,
  tripper_slug_taken: 409,
};

/** Checks a requested public URL for `userId`; `null` means it can be saved. */
export async function findTripperSlugIssue(
  slug: unknown,
  userId: string,
): Promise<TripperSlugIssue | null> {
  if (typeof slug !== "string" || !isValidTripperSlug(slug)) {
    return "tripper_slug_invalid";
  }
  const owner = await prisma.user.findFirst({
    where: { tripperSlug: slug, id: { not: userId } },
    select: { id: true },
  });
  return owner ? "tripper_slug_taken" : null;
}

/** True when a write lost a race for a unique value (Prisma P2002). */
export function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}
