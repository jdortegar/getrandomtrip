import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  completeJson: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@/lib/ai/aiService", () => ({ completeJson: mocks.completeJson }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    avoidCitySuggestion: {
      findUnique: mocks.findUnique,
      upsert: mocks.upsert,
    },
  },
}));

import {
  getAvoidCitySuggestions,
  parseAvoidCities,
} from "../avoidCitySuggestions";

const city = (en: string, countryCode = "AU") => ({ countryCode, en, es: en });
const names = ["Melbourne", "Cairns", "Perth", "Hobart", "Darwin", "Adelaide"];

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findUnique.mockResolvedValue(null);
  mocks.upsert.mockResolvedValue({});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getAvoidCitySuggestions", () => {
  it("returns saved cities without calling the AI", async () => {
    mocks.findUnique.mockResolvedValue({ cities: [city("Melbourne")] });
    expect(await getAvoidCitySuggestions("AU", "national")).toEqual([
      city("Melbourne"),
    ]);
    expect(mocks.completeJson).not.toHaveBeenCalled();
  });

  it("generates once and saves when nothing is stored", async () => {
    const cities = names.map((name) => city(name));
    mocks.completeJson.mockResolvedValue(JSON.stringify({ cities }));
    const [first, second] = await Promise.all([
      getAvoidCitySuggestions("AU", "national"),
      getAvoidCitySuggestions("AU", "national"),
    ]);
    expect(first).toEqual(cities);
    expect(second).toEqual(cities);
    expect(mocks.completeJson).toHaveBeenCalledTimes(1);
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { cities, countryCode: "AU", scope: "national" },
        // A concurrent or hand-edited row is never overwritten.
        update: {},
      }),
    );
  });

  it("returns null and saves nothing when the AI fails", async () => {
    mocks.completeJson.mockRejectedValue(new Error("down"));
    expect(await getAvoidCitySuggestions("AU", "national")).toBeNull();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("does not call the AI when the database cannot be read", async () => {
    mocks.findUnique.mockRejectedValue(new Error("no table"));
    expect(await getAvoidCitySuggestions("AU", "national")).toBeNull();
    expect(mocks.completeJson).not.toHaveBeenCalled();
  });

  it("still returns generated cities when saving fails", async () => {
    const cities = names.map((name) => city(name));
    mocks.completeJson.mockResolvedValue(JSON.stringify({ cities }));
    mocks.upsert.mockRejectedValue(new Error("write failed"));
    expect(await getAvoidCitySuggestions("AU", "national")).toEqual(cities);
  });
});

describe("parseAvoidCities", () => {
  it("drops foreign cities from a national list", () => {
    const raw = { cities: [city("Melbourne"), city("Auckland", "NZ")] };
    expect(parseAvoidCities(raw, "AU", "national")).toEqual([
      city("Melbourne"),
    ]);
  });

  it("drops invalid countries, duplicates, blanks and names with commas", () => {
    const valid = names.map((name) => city(name));
    const raw = {
      cities: [
        ...valid,
        city("Melbourne"),
        city("Atlantis", "ZZ"),
        city(" "),
        city("Perth, WA"),
        null,
      ],
    };
    expect(parseAvoidCities(raw, "AU", "world")).toEqual(valid);
  });

  it("rejects malformed or too short answers", () => {
    expect(parseAvoidCities({}, "AU", "national")).toBeNull();
    expect(parseAvoidCities({ cities: [] }, "AU", "national")).toBeNull();
    expect(
      parseAvoidCities({ cities: [city("Melbourne")] }, "AU", "world"),
    ).toBeNull();
  });
});
