import { describe, expect, it } from "vitest";
import { addProfilePlace, findCountryCode, removeProfileCountry, removeProfilePlace } from "../places";
import type { TripperProfileStoredPlace } from "@/types/tripperProfile";

const place = (countryCode: string, city = ""): TripperProfileStoredPlace => ({
  city,
  coordinates: null,
  countryCode,
  id: `${countryCode}-${city}`,
  isLocalExpert: false,
});
const names = (places: TripperProfileStoredPlace[]) => places.map(({ city, countryCode }) => `${countryCode}:${city}`);
const added = (places: TripperProfileStoredPlace[], countryCode: string, city = "") => {
  const result = addProfilePlace(places, countryCode, city);
  return result.ok ? names(result.places) : result.reason;
};

describe("addProfilePlace", () => {
  it("adds a country alone, or with a city", () => {
    expect(added([], "AR")).toEqual(["AR:"]);
    expect(added([], "AR", " Mendoza ")).toEqual(["AR:Mendoza"]);
  });

  it("puts the city in the place of a country that had none", () => {
    expect(added([place("AR"), place("MX")], "AR", "Mendoza")).toEqual(["MX:", "AR:Mendoza"]);
  });

  it("refuses what is already there", () => {
    expect(added([place("AR", "Mendoza")], "AR", "mendoza")).toBe("duplicate");
    expect(added([place("AR", "Mendoza")], "AR")).toBe("duplicateCountry");
  });
});

describe("removing", () => {
  it("keeps the country when its last city goes", () => {
    const places = [place("AR", "Mendoza"), place("AR", "Salta")];
    const one = removeProfilePlace(places, "AR-Mendoza");
    expect(names(one)).toEqual(["AR:Salta"]);
    expect(names(removeProfilePlace(one, "AR-Salta"))).toEqual(["AR:"]);
  });

  it("removes a country with all its cities", () => {
    expect(names(removeProfileCountry([place("AR", "Mendoza"), place("MX", "Oaxaca")], "AR"))).toEqual(["MX:Oaxaca"]);
  });
});

describe("findCountryCode", () => {
  it("finds a typed country, without minding accents or capitals", () => {
    expect(findCountryCode("mexico", "es")).toBe("MX");
    expect(findCountryCode("Spain", "en")).toBe("ES");
  });

  it("does not guess from a part of the name or a code", () => {
    expect(findCountryCode("Méx", "es")).toBe("");
    expect(findCountryCode("ch", "es")).toBe("");
  });
});
