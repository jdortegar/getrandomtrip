// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TripperProfileMediaCarousel } from "@/components/app/tripper-profile/TripperProfileMediaCarousel";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import type { TripperProfileMediaItem, TripperProfileMediaProvider } from "@/types/tripper";

vi.mock("next/navigation", () => ({ useParams: () => ({ locale: "es" }), usePathname: () => "/es" }));

const copy = es.tripperPublicProfile.media;
let harness: DomHarness;

function item(provider: TripperProfileMediaProvider, url: string): TripperProfileMediaItem {
  return { id: provider, isVisible: true, posterUrl: "", provider, title: `Pieza ${provider}`, url };
}

function open(media: TripperProfileMediaItem): Element {
  harness.render(<TripperProfileMediaCarousel copy={copy} items={[media]} name="Ana" />);
  expect(document.querySelector("iframe, [role=dialog]")).toBeNull();
  harness.click(harness.container.querySelector(`[aria-label="${copy.play}: ${media.title}"]`)!);
  const dialog = document.querySelector("[role=dialog]")!;
  expect(dialog.textContent).toContain(media.title);
  return dialog;
}

beforeEach(() => {
  harness = createDomHarness();
});
afterEach(() => harness.unmount());

describe("social media modal", () => {
  it.each([
    ["youtube", "https://www.youtube.com/watch?v=LXb3EKWsInQ", "youtube-nocookie.com/embed/LXb3EKWsInQ"],
    ["instagram", "https://www.instagram.com/p/DXiYOKaFxwb/", "instagram.com/p/DXiYOKaFxwb/embed"],
    ["tiktok", "https://www.tiktok.com/@a/video/6718335390845095173", "tiktok.com/player/v1/6718335390845095173"],
  ] as const)("plays %s inside the dialog and links to the original", (provider, url, src) => {
    const dialog = open(item(provider, url));
    expect(dialog.querySelector("iframe")?.getAttribute("src")).toContain(src);
    expect(dialog.querySelector("a")?.getAttribute("href")).toBe(url);
  });

  it("plays an uploaded video inside the dialog, without an outside link", () => {
    const dialog = open(item("upload", "/clip.mp4"));
    expect(dialog.querySelector("video")?.getAttribute("src")).toBe("/clip.mp4");
    expect(dialog.querySelector("a")).toBeNull();
  });

  it("offers the link when the piece can't be embedded", () => {
    const dialog = open(item("instagram", "https://www.instagram.com/ana/"));
    expect(dialog.querySelector("iframe")).toBeNull();
    const link = dialog.querySelector("a");
    expect(link?.textContent).toBe(copy.openProfile);
    expect(link?.getAttribute("href")).toBe("https://www.instagram.com/ana/");
  });

  it("removes the player and returns the focus when the dialog closes", async () => {
    const dialog = open(item("youtube", "https://youtu.be/LXb3EKWsInQ"));
    harness.click(dialog.querySelector(`[aria-label="${copy.stop}"]`)!);
    expect(document.querySelector("iframe")).toBeNull();
    await vi.waitFor(() => expect(document.activeElement?.getAttribute("aria-haspopup")).toBe("dialog"));
  });
});
