import { describe, expect, it } from "vitest";
import { buildJourneyCheckoutPayload } from "../journeyCheckoutPayload";

const params = new URLSearchParams({
  travelType: "couple",
  originCountry: "Argentina",
  originCity: "Buenos Aires",
});

describe("buildJourneyCheckoutPayload — what Pagar sends", () => {
  it("carries the current landing's slug", () => {
    expect(buildJourneyCheckoutPayload(params, "carla").tripper).toBe("carla");
  });

  it("sends an explicit null when the journey has no landing, so the server clears the draft's Tripper", () => {
    const payload = buildJourneyCheckoutPayload(params, undefined);

    expect(payload).toHaveProperty("tripper", null);
    expect(JSON.parse(JSON.stringify(payload))).toHaveProperty("tripper", null);
  });

  it("saves the draft as SAVED with the journey's trip fields", () => {
    const payload = buildJourneyCheckoutPayload(params, "carla");

    expect(payload.status).toBe("SAVED");
    expect(payload.originCity).toBe("Buenos Aires");
  });
});
