import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(async () => ({ user: { id: "user_123" } })),
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const store = vi.hoisted(() => ({ delete: vi.fn(), set: vi.fn() }));
vi.mock("@netlify/blobs", () => ({ getStore: () => store }));

import { DELETE as deleteByPath } from "../[...path]/route";
import { DELETE as deleteByKey, POST } from "../route";

const FEATURES = ["tripper-profile", "tripper-profile-video", "tripper-profile-parts"];

beforeEach(() => vi.clearAllMocks());

describe.each(FEATURES)("files of %s", (feature) => {
  it("cannot be uploaded without the profile checks", async () => {
    const body = new FormData();
    body.set("feature", feature);
    body.set("file", new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }));
    const request = new NextRequest("http://localhost/api/upload", { method: "POST" });
    request.formData = async () => body;
    expect((await POST(request)).status).toBe(403);
    expect(store.set).not.toHaveBeenCalled();
  });

  it("cannot be deleted, not even by their owner", async () => {
    const key = `user_123/${feature}/x.webp`;
    const request = new NextRequest(`http://localhost/api/upload?key=${key}`, { method: "DELETE" });
    expect((await deleteByKey(request)).status).toBe(403);
    expect(
      (await deleteByPath(request, { params: Promise.resolve({ path: key.split("/") }) })).status,
    ).toBe(403);
    expect(store.delete).not.toHaveBeenCalled();
  });
});
