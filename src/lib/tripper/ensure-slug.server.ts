import { refreshPublicContent } from "@/lib/cache/publicContent";
import { prisma } from "@/lib/prisma";
import { generateUniqueTripperSlug } from "@/lib/db/tripper-queries";
import { isUniqueConflict } from "@/lib/tripper/slug.server";

const MAX_ATTEMPTS = 3;

/**
 * Gives a new Tripper a public URL made from their name, unless they already
 * have one (e.g. an admin set it before inviting them). Never throws: a
 * missing URL can be set later and must not fail the signup or the invitation.
 */
export async function ensureTripperSlug(userId: string): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, tripperSlug: true },
    });
    if (!user || user.tripperSlug) return;

    for (let attempt = 1; ; attempt += 1) {
      const tripperSlug = await generateUniqueTripperSlug(user.name, userId);
      try {
        // The null guard keeps a URL an admin set in the meantime.
        await prisma.user.updateMany({
          where: { id: userId, tripperSlug: null },
          data: { tripperSlug },
        });
        refreshPublicContent();
        return;
      } catch (error) {
        if (!isUniqueConflict(error) || attempt === MAX_ATTEMPTS) throw error;
      }
    }
  } catch (error) {
    console.error("[ensureTripperSlug] could not assign a public URL", error);
  }
}
