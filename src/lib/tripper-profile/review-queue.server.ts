import { prisma } from "@/lib/prisma";
import type { WaitingTripperProfile } from "@/types/tripperProfile";

const ROW = {
  id: true,
  profile: { select: { user: { select: { email: true, id: true, name: true } } } },
  submittedAt: true,
} as const;

/** Profiles waiting for an admin, oldest first. */
export async function listWaitingProfiles(): Promise<WaitingTripperProfile[]> {
  const versions = await prisma.tripperProfileVersion.findMany({
    orderBy: { submittedAt: "asc" },
    select: ROW,
    where: { status: "PENDING_REVIEW" },
  });
  return versions.map(({ id, profile, submittedAt }) => ({
    id,
    submittedAt: submittedAt.toISOString(),
    tripper: profile.user,
  }));
}
