import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const requireAdmin = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin }));
const publish = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/publication.server", () => ({ publishProfile: publish }));

import { POST } from "../route";

const BODY = { note: " Hola ", revision: 5, waitingVersionId: "v1" };
const post = (body: unknown = BODY) =>
  POST(new NextRequest("http://localhost/x", { body: JSON.stringify(body), method: "POST" }), {
    params: Promise.resolve({ userId: "owner" }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  requireAdmin.mockResolvedValue({ adminId: "admin", ok: true });
  publish.mockResolvedValue({ ok: true });
});

describe("POST /api/admin/tripper-profiles/[userId]/publish", () => {
  it("is only for admins", async () => {
    requireAdmin.mockResolvedValue({ errorResponse: NextResponse.json({}, { status: 403 }), ok: false });
    expect((await post()).status).toBe(403);
    expect(publish).not.toHaveBeenCalled();
  });

  it("publishes the revision and version the admin is looking at", async () => {
    expect((await post()).status).toBe(200);
    expect(publish).toHaveBeenCalledWith({ adminId: "admin", note: "Hola", revision: 5, userId: "owner", waitingVersionId: "v1" });
    expect((await post({ revision: 5, waitingVersionId: null })).status).toBe(200);
    expect(publish.mock.calls[1][0]).toMatchObject({ note: "", waitingVersionId: null });
  });

  it.each([{}, { ...BODY, revision: 0 }, { ...BODY, waitingVersionId: undefined }, { ...BODY, waitingVersionId: 3 }, { ...BODY, note: "a".repeat(601) }, { ...BODY, note: 3 }])(
    "refuses an incomplete request: %j",
    async (body) => {
      expect((await post(body)).status).toBe(400);
      expect(publish).not.toHaveBeenCalled();
    },
  );

  it.each([["conflict", 409, "draft_conflict"], ["review_changed", 409, "review_changed"]])("maps %s to %i", async (reason, status, error) => {
    publish.mockResolvedValue({ ok: false, reason });
    const res = await post();
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(error);
  });

  it("lists what is missing", async () => {
    const issues = [{ code: "required", path: "city" }];
    publish.mockResolvedValue({ issues, ok: false, reason: "incomplete" });
    const res = await post();
    expect(res.status).toBe(422);
    expect((await res.json()).issues).toEqual(issues);
  });
});
