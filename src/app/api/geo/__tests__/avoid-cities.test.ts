import { beforeEach, expect, it, vi } from "vitest";

const getSuggestions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/server/avoidCitySuggestions", () => ({
  getAvoidCitySuggestions: getSuggestions,
}));

import { GET } from "../avoid-cities/route";

const get = (query: string) =>
  GET(new Request(`http://localhost/api/geo/avoid-cities?${query}`));

beforeEach(() => getSuggestions.mockReset());

it("returns the suggestions for a country and scope", async () => {
  const cities = [{ countryCode: "AU", en: "Perth", es: "Perth" }];
  getSuggestions.mockResolvedValue(cities);
  const res = await get("country=AU&scope=national");
  expect(await res.json()).toEqual({ cities });
  expect(getSuggestions).toHaveBeenCalledWith("AU", "national");
});

it.each(["country=ZZ&scope=national", "country=AU&scope=moon", "scope=world"])(
  "rejects %s without generating anything",
  async (query) => {
    expect((await get(query)).status).toBe(400);
    expect(getSuggestions).not.toHaveBeenCalled();
  },
);

it("returns an empty, uncached list when no suggestions are available", async () => {
  getSuggestions.mockResolvedValue(null);
  const res = await get("country=AU&scope=national");
  expect(await res.json()).toEqual({ cities: [] });
  expect(res.headers.get("cache-control")).toBe("no-store");
});
