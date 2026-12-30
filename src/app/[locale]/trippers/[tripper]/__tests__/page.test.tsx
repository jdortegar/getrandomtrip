import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tripperProfileViewFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import es from "@/dictionaries/es.json";

const getTripperBySlug = vi.hoisted(() => vi.fn());
const getPublicProfile = vi.hoisted(() => vi.fn());
const getAllTestimonialsForTripper = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/tripper-queries", () => ({ getAllTrippers: vi.fn(), getTripperBySlug }));
vi.mock("@/lib/tripper-profile/public-page.server", () => ({ getPublicProfile, getPublicProfileContent: vi.fn() }));
vi.mock("@/lib/helpers/Tripper", () => ({ getAllTestimonialsForTripper }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: vi.fn(),
  useParams: () => ({ locale: "es" }),
  usePathname: () => "/trippers/ana",
}));

import Page from "../page";

async function open() {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(await Page({ params: Promise.resolve({ locale: "es", tripper: "ana" }) }));
  return root;
}

beforeEach(() => {
  vi.clearAllMocks();
  getAllTestimonialsForTripper.mockResolvedValue([]);
  getTripperBySlug.mockResolvedValue({ status: "ok", tripper: { id: "t1", name: "Cuenta", tripperSlug: "ana" } });
  getPublicProfile.mockResolvedValue({
    editorialStories: [],
    journeyHrefs: { couple: "/c", family: "/f", group: "/g", honeymoon: "/h", paws: "/p", solo: "/s" },
    offeredTypes: ["solo"],
    ratings: { solo: "4.9" },
    stories: [],
    view: tripperProfileViewFixture("es"),
  });
});

describe("a Tripper's page", () => {
  it("shows the profile, with its cards and ratings, and describes it to search engines", async () => {
    const root = await open();
    expect(root.querySelector("h1")?.textContent).toBe("NicoAranda.");
    expect(root.querySelector('a[href="/s"] [data-component=ReviewBadge]')?.textContent).toBe("4.9");
    expect(root.querySelector('a[href="/c"]')?.textContent).toContain("Randomtrip");
    const schema = root.querySelector('script[type="application/ld+json"]')?.textContent ?? "";
    expect(schema).toContain("ProfilePage");
    expect(schema).toContain("/trippers/ana");
    expect(schema).toContain("Nico Aranda");
    expect(schema).not.toContain("Cuenta");
  });

  it("keeps the testimonials, before the questions", async () => {
    getAllTestimonialsForTripper.mockResolvedValue([{ author: "Luz", country: "Perú", quote: "Inolvidable." }]);
    const root = await open();
    const text = root.textContent ?? "";
    expect(text).toContain("Inolvidable.");
    expect(text.indexOf("Inolvidable.")).toBeLessThan(text.indexOf(es.tripperPublicProfile.faq.title));
  });

  it("shows the notice, and no profile, for an inactive Tripper", async () => {
    getTripperBySlug.mockResolvedValue({ name: "Ana", status: "inactive" });
    const root = await open();
    expect(root.textContent).toContain(es.trippers.unavailable.title.replace("{name}", "Ana").replace("{{name}}", "Ana"));
    expect(getPublicProfile).not.toHaveBeenCalled();
  });

  it("does not exist for an unknown address", async () => {
    getTripperBySlug.mockResolvedValue({ status: "not_found" });
    await expect(open()).rejects.toThrow("NOT_FOUND");
  });
});
