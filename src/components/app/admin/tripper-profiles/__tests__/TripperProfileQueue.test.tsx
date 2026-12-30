import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { TripperProfileQueue } from "../TripperProfileQueue";

const profiles = [
  { id: "v1", submittedAt: "2026-12-29T10:00:00.000Z", tripper: { email: "ana@example.com", id: "owner_1", name: "Ana" } },
];

describe("TripperProfileQueue", () => {
  it.each([
    ["es", es, "/dashboard/admin/tripper-profiles/owner_1", "29 dic 2026"],
    ["en", en, "/en/dashboard/admin/tripper-profiles/owner_1", "Dec 29, 2026"],
  ] as const)("links each waiting profile to that person's editor (%s)", (locale, dict, href, date) => {
    const copy = dict.tripperProfileReview.queue;
    const html = renderToStaticMarkup(<TripperProfileQueue copy={copy} locale={locale} profiles={profiles} />);
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain(`${copy.review}: Ana`);
    expect(html).toContain(date);
  });

  it("says so when nothing waits", () => {
    const copy = es.tripperProfileReview.queue;
    const html = renderToStaticMarkup(<TripperProfileQueue copy={copy} locale="es" profiles={[]} />);
    expect(html).toContain(copy.empty);
    expect(html).not.toContain("<table");
  });
});
