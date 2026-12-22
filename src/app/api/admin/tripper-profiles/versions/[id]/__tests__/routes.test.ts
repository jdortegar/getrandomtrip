import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const requireAdmin = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin }));
const decide = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/reviews.server", () => ({ decideProfileVersion: decide }));

import { POST as approve } from "../approve/route";
import { POST as requestChanges } from "../request-changes/route";

const props = { params: Promise.resolve({ id: "v1" }) };
const request = (body: unknown = {}) =>
  new NextRequest("http://localhost/x", { body: JSON.stringify(body), method: "POST" });

beforeEach(() => {
  vi.resetAllMocks();
  requireAdmin.mockResolvedValue({ adminId: "admin", ok: true });
  decide.mockResolvedValue({ ok: true });
});

describe("profile review decisions", () => {
  it("are only for admins", async () => {
    requireAdmin.mockResolvedValue({ errorResponse: NextResponse.json({}, { status: 403 }), ok: false });
    expect((await approve(request(), props)).status).toBe(403);
    expect((await requestChanges(request({ note: "x" }), props)).status).toBe(403);
    expect(decide).not.toHaveBeenCalled();
  });

  it("approves a version", async () => {
    expect((await approve(request(), props)).status).toBe(200);
    expect(decide).toHaveBeenCalledWith("v1", "admin", { approve: true });
  });

  it("asks for changes with the trimmed comment", async () => {
    expect((await requestChanges(request({ note: "  Otra foto " }), props)).status).toBe(200);
    expect(decide).toHaveBeenCalledWith("v1", "admin", { approve: false, note: "Otra foto" });
  });

  it.each([{}, { note: "  " }, { note: 3 }, { note: "a".repeat(601) }])("needs a comment of up to 600 characters: %j", async (body) => {
    const res = await requestChanges(request(body), props);
    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe("invalid_note");
    expect(decide).not.toHaveBeenCalled();
  });

  it.each([["not_waiting", 409], ["not_found", 404]])("maps %s to %i", async (reason, status) => {
    decide.mockResolvedValue({ ok: false, reason });
    expect((await approve(request(), props)).status).toBe(status);
    expect((await requestChanges(request({ note: "x" }), props)).status).toBe(status);
  });
});
