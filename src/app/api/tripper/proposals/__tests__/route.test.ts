import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const svc = vi.hoisted(() => ({
  listReferredTravelers: vi.fn(),
  proposeTraveler: vi.fn(),
}));
vi.mock("@/lib/tripper/proposals.server", () => svc);

import { getServerSession } from "next-auth";
import { GET, POST } from "../route";

const session = getServerSession as ReturnType<typeof vi.fn>;
const post = (body: unknown) =>
  new Request("http://localhost/api/tripper/proposals", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ user: { id: "t1" } });
});

describe("GET /api/tripper/proposals", () => {
  it("401 without a session", async () => {
    session.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(svc.listReferredTravelers).not.toHaveBeenCalled();
  });

  it("returns the caller's referred travelers", async () => {
    svc.listReferredTravelers.mockResolvedValue([
      { id: "u1", name: "Ana", state: "available" },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      travelers: [{ id: "u1", name: "Ana", state: "available" }],
    });
    expect(svc.listReferredTravelers).toHaveBeenCalledWith("t1");
  });
});

describe("POST /api/tripper/proposals", () => {
  it("401 without a session", async () => {
    session.mockResolvedValue(null);
    expect((await POST(post({ userId: "u1" }))).status).toBe(401);
  });

  it.each([["not json"], [{}], [{ userId: 5 }], [{ userId: "" }]])(
    "400 on an invalid body %j",
    async (body) => {
      expect((await POST(post(body))).status).toBe(400);
      expect(svc.proposeTraveler).not.toHaveBeenCalled();
    },
  );

  it("proposes using the session user as proposer, never a body field", async () => {
    svc.proposeTraveler.mockResolvedValue({
      ok: true,
      proposal: { id: "p1", status: "PENDING" },
    });
    const res = await POST(post({ userId: "u1", proposerId: "evil" }));
    expect(res.status).toBe(201);
    expect(svc.proposeTraveler).toHaveBeenCalledWith({
      proposerId: "t1",
      userId: "u1",
    });
  });

  it.each([
    ["not_tripper", 403],
    ["not_referred", 403],
    ["already_tripper", 409],
    ["already_pending", 409],
  ])("maps %s to %i", async (reason, status) => {
    svc.proposeTraveler.mockResolvedValue({ ok: false, reason });
    const res = await POST(post({ userId: "u1" }));
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(reason);
  });
});
