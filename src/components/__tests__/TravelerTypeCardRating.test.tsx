import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TravelerTypeCard from "@/components/TravelerTypeCard";
import { TRAVELER_TYPE_RATINGS } from "@/lib/constants/traveler-type-ratings";

describe("travel-type card rating", () => {
  it("gives every travel type its own placeholder rating between 4 and 5", () => {
    const values = Object.values(TRAVELER_TYPE_RATINGS).map(Number);
    expect(Object.keys(TRAVELER_TYPE_RATINGS).sort()).toEqual(
      ["couple", "family", "group", "honeymoon", "paws", "solo"],
    );
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(4);
      expect(value).toBeLessThanOrEqual(5);
    }
    expect(new Set(values).size).toBeGreaterThan(1);
  });

  it("shows the rating it is given, and none without one", () => {
    const rated = renderToStaticMarkup(
      <TravelerTypeCard fill href="/x" imageUrl="/a.jpg" rating="4.8" title="T" />,
    );
    expect(rated).toContain(">4.8<");
    expect(rated).not.toContain(">4.6<");
    const plain = renderToStaticMarkup(
      <TravelerTypeCard fill href="/x" imageUrl="/a.jpg" title="T" />,
    );
    expect(plain).not.toContain('data-component="ReviewBadge"');
  });
});
