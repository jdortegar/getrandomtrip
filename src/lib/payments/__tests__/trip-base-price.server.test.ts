import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import type { TripRequest } from "@prisma/client";
import { getBasePricePerPerson } from "@/lib/data/traveler-types";
import { computeTripBill } from "@/lib/payments/trip-bill.server";
import { loadTripTotalsAt, totalsAtPrice } from "@/lib/payments/trip-totals.server";

const trip = {
  type: "couple",
  level: "essenza",
  pax: 2,
  paxDetails: null,
  addons: [],
  avoidDestinations: [],
  accommodationType: "any",
  transport: "plane",
  climate: "any",
  maxTravelTime: "no-limit",
  departPref: "any",
  arrivePref: "any",
  nights: 3,
  originCountry: "Argentina",
  originCity: "Buenos Aires",
  tripperId: "tripper",
} as unknown as TripRequest;

describe("what a Tripper's trip is charged", () => {
  beforeEach(() => {
    db.user.findUnique.mockResolvedValue({
      tripperPriceOverrides: { couple: { essenza: 9999 } },
    });
  });

  it.each([
    ["the Tripper's price", false, 9999],
    ["the Randomtrip base price", true, getBasePricePerPerson("couple", "essenza")],
  ])("charges %s when usesBasePrice is set accordingly", async (_name, usesBasePrice, price) => {
    const priced = { ...trip, usesBasePrice } as TripRequest;
    const expected = totalsAtPrice(priced, price)(2);

    expect((await computeTripBill(priced, 2)).totals).toEqual(expected);
    expect((await loadTripTotalsAt(priced))(2)).toEqual(expected);
  });
});
