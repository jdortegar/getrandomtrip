import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";

const { findTripperIdBySlug } = vi.hoisted(() => ({ findTripperIdBySlug: vi.fn() }));
vi.mock("@/lib/tripper/attribution-server", () => ({ findTripperIdBySlug }));
import { GET } from "../route";

const get = (query: string) =>
  GET(new NextRequest(`http://localhost/api/attribution/tripper-id${query}`));

it("returns only the ID, uncached", async () => {
  findTripperIdBySlug.mockResolvedValue("u-ana");
  const res = await get("?slug=ana");
  expect(await res.json()).toEqual({ id: "u-ana" });
  expect(res.headers.get("cache-control")).toBe("no-store");
});

it("returns null without a slug and does not query", async () => {
  findTripperIdBySlug.mockClear();
  expect(await (await get("")).json()).toEqual({ id: null });
  expect(findTripperIdBySlug).not.toHaveBeenCalled();
});
