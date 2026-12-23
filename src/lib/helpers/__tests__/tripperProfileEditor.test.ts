import { describe, expect, it } from "vitest";
import { hasProfilePlace, isValidMediaUrl, moveListItem } from "../tripperProfileEditor";

describe("tripper profile field helpers", () => {
  it("accepts only public post URLs per provider", () => {
    expect(isValidMediaUrl("youtube", "https://www.youtube.com/watch?v=LXb3EKWsInQ")).toBe(true);
    expect(isValidMediaUrl("youtube", "https://youtu.be/LXb3EKWsInQ")).toBe(true);
    expect(isValidMediaUrl("instagram", "https://www.instagram.com/p/DXiYOKaFxwb/")).toBe(true);
    expect(isValidMediaUrl("instagram", "https://www.instagram.com/getrandomtrip.es/")).toBe(false);
    expect(
      isValidMediaUrl("tiktok", "https://www.tiktok.com/@scout2015/video/6718335390845095173"),
    ).toBe(true);
    expect(isValidMediaUrl("tiktok", "https://vm.tiktok.com/ZMabc/")).toBe(false);
  });

  it("moves list items without mutating and ignores out-of-range moves", () => {
    const list = ["a", "b", "c"];
    expect(moveListItem(list, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveListItem(list, 0, -1)).toBe(list);
    expect(list).toEqual(["a", "b", "c"]);
  });

  it("matches places by country and city, case-insensitively", () => {
    const places = [{ city: "Mendoza", countryCode: "AR" }];
    expect(hasProfilePlace(places, "AR", "mendoza ")).toBe(true);
    expect(hasProfilePlace(places, "AR", undefined)).toBe(false);
  });
});
