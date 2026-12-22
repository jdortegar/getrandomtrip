import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const authorize = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/access.server", () => ({ authorizeProfileAccess: authorize }));
const submit = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/reviews.server", () => ({ submitProfileForReview: submit }));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/x", { body: JSON.stringify(body), method: "POST" }), {
    params: Promise.resolve({ userId: "owner" }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  authorize.mockResolvedValue({ callerId: "owner", ok: true });
  submit.mockResolvedValue({ ok: true });
});

describe("POST /api/tripper-profiles/[userId]/submit", () => {
  it("submits the revision the Tripper is looking at", async () => {
    expect((await post({ revision: 4 })).status).toBe(200);
    expect(submit).toHaveBeenCalledWith("owner", 4);
  });

  it("is refused to people without access and to admins, who do not review their own work", async () => {
    authorize.mockResolvedValueOnce({ ok: false, response: NextResponse.json({}, { status: 403 }) });
    expect((await post({ revision: 4 })).status).toBe(403);
    authorize.mockResolvedValueOnce({ callerId: "admin", ok: true });
    expect((await post({ revision: 4 })).status).toBe(403);
    expect(submit).not.toHaveBeenCalled();
  });

  it("lists what is missing", async () => {
    const issues = [{ code: "required", path: "city" }];
    submit.mockResolvedValue({ issues, ok: false, reason: "incomplete" });
    const res = await post({ revision: 4 });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "incomplete_profile", issues });
  });

  it("answers 409 for an old revision and 400 without one", async () => {
    submit.mockResolvedValue({ ok: false, reason: "conflict" });
    expect((await post({ revision: 3 })).status).toBe(409);
    expect((await post({})).status).toBe(400);
  });
});
