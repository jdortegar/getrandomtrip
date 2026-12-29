import { describe, expect, it } from "vitest";
import { buildRevealPreviewTrip } from "@/lib/admin/revealPreview";

const experience = {
  destinationCity: "Junín",
  destinationCountry: "Argentina",
  heroImage: "/junin.jpg",
  id: "B",
  teaser: "A pause on the road.",
  title: "Two days to share the road",
};
const trip = {
  actualDestination: "Mendoza, Argentina",
  experienceId: "A",
  nights: 2,
};

describe("buildRevealPreviewTrip", () => {
  it("plays the stored destination while the saved experience is selected", () => {
    const preview = buildRevealPreviewTrip(trip, { ...experience, id: "A" });
    expect(preview.actualDestination).toBe("Mendoza, Argentina");
  });

  it("plays the destination that saving would store for a new selection", () => {
    const preview = buildRevealPreviewTrip(trip, experience);
    expect(preview.actualDestination).toBe("Junín, Argentina");
    expect(preview.experience).toMatchObject({
      heroImage: "/junin.jpg",
      teaser: "A pause on the road.",
    });
  });

  it("leaves the destination to the experience when the trip stores none", () => {
    const preview = buildRevealPreviewTrip(
      { ...trip, actualDestination: null },
      { ...experience, id: "A" },
    );
    expect(preview.actualDestination).toBeNull();
    expect(preview.experience?.destinationCity).toBe("Junín");
  });

  it("always presents the trip as revealed", () => {
    expect(buildRevealPreviewTrip(trip, experience).status).toBe("REVEALED");
  });
});
