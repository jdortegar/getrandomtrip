import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { getServerSession } from "next-auth";
import { PUT } from "../route";

const put = (slug: unknown, userId = "owner") =>
  PUT(
    new NextRequest("http://localhost/x", { body: JSON.stringify({ slug }), method: "PUT" }),
    { params: Promise.resolve({ userId }) },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: "owner" } });
  db.user.findUnique.mockResolvedValue({ roles: ["TRAVELER", "TRIPPER"] });
  db.user.findFirst.mockResolvedValue(null);
});

describe("PUT /api/tripper-profiles/[userId]/url", () => {
  it("applies the new URL at once, without touching the profile", async () => {
    const res = await put("ana-2");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ slug: "ana-2" });
    expect(db.user.update).toHaveBeenCalledWith({ data: { tripperSlug: "ana-2" }, where: { id: "owner" } });
  });

  it.each(["", "Ana Paz", null, "a".repeat(61)])("refuses an invalid or empty URL: %j", async (slug) => {
    const res = await put(slug);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("tripper_slug_invalid");
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("refuses a URL that someone else has, also when they take it meanwhile", async () => {
    db.user.findFirst.mockResolvedValueOnce({ id: "other" });
    expect((await put("taken")).status).toBe(409);
    db.user.update.mockRejectedValue({ code: "P2002" });
    const res = await put("taken");
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("tripper_slug_taken");
  });

  it("refuses another Tripper", async () => {
    expect((await put("ana-2", "someone-else")).status).toBe(403);
    expect(db.user.update).not.toHaveBeenCalled();
  });
});
