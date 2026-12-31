import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ──────────────────────────────────────────────────────────────────────

vi.mock("@/lib/db/tripper-queries", () => ({ getAllTrippers: vi.fn(), getTripperBySlug: vi.fn() }));
const profile = vi.hoisted(() => ({ getPublicProfile: vi.fn(), getPublicProfileContent: vi.fn() }));
vi.mock("@/lib/tripper-profile/public-page.server", () => profile);
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/helpers/Tripper", () => ({ getAllTestimonialsForTripper: vi.fn().mockResolvedValue([]) }));

// ── Imports (after mocks) ──────────────────────────────────────────────────────
import { getTripperBySlug } from "@/lib/db/tripper-queries";

type PageModule = typeof import("../page");

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractOgImageUrl(metadata: Awaited<ReturnType<PageModule["generateMetadata"]>>): string | undefined {
  const ogImages = metadata.openGraph?.images;
  if (!ogImages) return undefined;
  const firstImage = Array.isArray(ogImages) ? ogImages[0] : ogImages;
  if (!firstImage) return undefined;
  if (typeof firstImage === "string") return firstImage;
  if ("url" in firstImage) return firstImage.url as string;
  return undefined;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const found = { status: "ok", tripper: { id: "tripper-1", tripperSlug: "jane-doe" } };

function showProfile({ body = "Travel guide", cover = "", portrait = "" }) {
  vi.mocked(getTripperBySlug).mockResolvedValue(found as never);
  profile.getPublicProfileContent.mockResolvedValue({
    view: { bio: { body }, identity: { cover: { url: cover }, name: "Jane D.", portrait: { url: portrait } } },
  });
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe("generateMetadata of a Tripper's page", () => {
  let generateMetadata: PageModule["generateMetadata"];

  beforeEach(async () => {
    vi.clearAllMocks();
    ({ generateMetadata } = await import("../page"));
  });

  const load = (locale?: string) => generateMetadata({ params: Promise.resolve({ locale, tripper: "jane-doe" }) });

  it("uses the name and bio of the profile being shown", async () => {
    showProfile({});
    const metadata = await load();
    expect(metadata.title).toBe("Jane D. | Randomtrip");
    expect(metadata.description).toBe("Travel guide");
  });

  it("describes a profile without a bio in the language of the page", async () => {
    showProfile({ body: "" });
    expect((await load("en")).description).toContain("Meet Jane D.");
    expect((await load("es")).description).toContain("Conoce a Jane D.");
  });

  it.each([
    ["the cover", { cover: "/cover.webp", portrait: "/me.webp" }, "/cover.webp"],
    ["the portrait without a cover", { portrait: "/me.webp" }, "/me.webp"],
    ["Randomtrip's image without photos", {}, "/images/opengraph.png"],
  ])("shares %s", async (_case, photos, expected) => {
    showProfile(photos);
    expect(extractOgImageUrl(await load())).toBe(expected);
  });

  it("returns minimal metadata when tripper is not found", async () => {
    vi.mocked(getTripperBySlug).mockResolvedValue({ status: "not_found" });
    const metadata = await load();
    expect(metadata.title).toBe("Randomtrip");
    expect(metadata.openGraph).toBeUndefined();
  });
});
