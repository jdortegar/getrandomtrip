import { describe, expect, it } from "vitest";
import { calculatePaymentTotals } from "@/lib/helpers/payment-totals";
import { paymentTotalsInputFromTripRequest } from "@/lib/helpers/trip-request-pricing";
import {
  formatTransportPreferences,
  formatTripTransport,
  getTripTransportPreferences,
  resolveTripTransport,
} from "@/lib/helpers/transport";

const labels = {
  anyLabel: "Any transport",
  optionLabels: { bus: "Bus", plane: "Plane", ship: "Ship", train: "Train" },
};

describe("transport ranking", () => {
  it.each([
    [[], "Any transport"],
    [["train"], "Train"],
    [["train", "plane"], "1. Train · 2. Plane"],
  ])("formats %j as %s", (ids, expected) => {
    expect(formatTransportPreferences(ids, labels)).toBe(expected);
  });

  it.each([
    ["stored ranking", { transport: "train", transportPreferences: ["train", "bus"] }, ["train", "bus"]],
    ["trip saved before rankings", { transport: "plane", transportPreferences: [] }, ["plane"]],
    ["legacy Spanish id", { transport: "avion" }, ["plane"]],
    ["no preference", { transport: "any", transportPreferences: [] }, []],
    ["XSED own car", { transport: "own-car" }, []],
  ])("reads the ranking of a %s", (_name, trip, expected) => {
    expect(getTripTransportPreferences(trip)).toEqual(expected);
  });
});

describe("booking transport policy", () => {
  it.each([undefined, null, "", "plane", "bus", "own-car"])(
    "resolves XSED %s transport to the traveler's own car",
    (transport) => {
      expect(resolveTripTransport("xsed", transport)).toBe("own-car");
    },
  );

  it.each([
    ["couple", undefined, "any"],
    ["family", "", "any"],
    ["group", "train", "train"],
    ["solo", "bus", "bus"],
    ["paws", "ship", "ship"],
  ])("preserves %s journey transport %s", (type, transport, expected) => {
    expect(resolveTripTransport(type, transport)).toBe(expected);
  });

  it.each(["Own car", "Auto propio"])(
    "uses localized %s for stale and canonical XSED rows",
    (label) => {
      for (const transport of ["plane", "own-car"]) {
        expect(formatTripTransport({ type: "xsed", transport }, labels, label)).toBe(label);
      }
      expect(formatTripTransport({ type: "couple", transport: "plane" }, labels, label)).toBe("Plane");
    },
  );

  it("does not change XSED payment totals when transport is canonicalized", () => {
    const trip = {
      type: "xsed", level: "family", pax: 2, city: "Buenos Aires",
      country: "Argentina", transport: "plane",
    };
    const before = paymentTotalsInputFromTripRequest(trip, null)!;
    const after = paymentTotalsInputFromTripRequest({
      ...trip, transport: resolveTripTransport(trip.type, trip.transport),
    }, null)!;
    expect(calculatePaymentTotals(after)).toEqual(calculatePaymentTotals(before));
    expect(calculatePaymentTotals(after).totalTrip).toBe(500);
  });
});
