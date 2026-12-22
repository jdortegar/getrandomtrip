import { prisma } from "@/lib/prisma";
import type {
  SubmittedTripperProfile,
  TripperProfileContent,
  WaitingTripperProfile,
} from "@/types/tripperProfile";

const ROW = {
  id: true,
  profile: { select: { user: { select: { email: true, name: true } } } },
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

export async function getSubmittedProfile(id: string): Promise<SubmittedTripperProfile | null> {
  const version = await prisma.tripperProfileVersion.findUnique({
    select: { ...ROW, content: true, status: true },
    where: { id },
  });
  if (!version) return null;
  return {
    content: version.content as unknown as TripperProfileContent,
    id: version.id,
    isWaiting: version.status === "PENDING_REVIEW",
    submittedAt: version.submittedAt.toISOString(),
    tripper: version.profile.user,
  };
}
