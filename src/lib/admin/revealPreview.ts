import type { AdminTripRequest, AssignableExperience } from "@/lib/admin/types";
import type { DestinationHeroTrip } from "@/types/tripDetails";

/**
 * The trip as the traveler's reveal would present it with `experience`
 * assigned. The saved experience keeps the destination stored on the trip; a
 * new selection uses the one `PATCH /api/admin/trip-requests/[id]` would store.
 */
export function buildRevealPreviewTrip(
  trip: Pick<AdminTripRequest, "actualDestination" | "experienceId" | "nights">,
  experience: AssignableExperience,
): DestinationHeroTrip {
  return {
    actualDestination:
      experience.id === trip.experienceId
        ? trip.actualDestination
        : `${experience.destinationCity}, ${experience.destinationCountry}`,
    experience,
    nights: trip.nights,
    status: "REVEALED",
  };
}
