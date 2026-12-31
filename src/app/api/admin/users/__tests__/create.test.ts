import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ user: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() } }));
const session = vi.hoisted(() => vi.fn());
const ensureTripperSlug = vi.hoisted(() => vi.fn());
vi.mock("next-auth", () => ({ getServerSession: session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/accessInviteTokens", () => ({ getAccessInviteStatuses: vi.fn() }));
vi.mock("@/lib/tripper/ensure-slug.server", () => ({ ensureTripperSlug }));

import { POST } from "../route";

const create = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/admin/users", { body: JSON.stringify(body), method: "POST" }));

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ user: { id: "admin" } });
  db.user.findUnique.mockResolvedValue({ id: "admin", roles: ["ADMIN"] });
  db.user.findMany.mockResolvedValue([]);
  db.user.create.mockResolvedValue({ id: "new" });
});

describe("POST /api/admin/users", () => {
  it("creates a hidden traveler account that nobody can sign in to, with a public URL reserved", async () => {
    const res = await create({ email: " Ana@Example.com ", name: " Ana Pérez " });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ user: { id: "new" } });
    expect(db.user.create).toHaveBeenCalledWith({
      data: { email: "ana@example.com", hiddenUntilProfileApproved: true, name: "Ana Pérez", roles: ["TRAVELER"] },
      select: { id: true },
    });
    expect(ensureTripperSlug).toHaveBeenCalledWith("new");
  });

  it("ignores any other field in the request", async () => {
    await create({ email: "ana@example.com", emailVerified: "2026-01-01", name: "Ana", password: "x", roles: ["ADMIN"] });
    expect(Object.keys(db.user.create.mock.calls[0][0].data).sort()).toEqual(["email", "hiddenUntilProfileApproved", "name", "roles"]);
    expect(db.user.create.mock.calls[0][0].data.roles).toEqual(["TRAVELER"]);
  });

  it.each([
    [{ email: "ana@example.com", name: " " }, "invalid_name"],
    [{ email: "ana@example.com" }, "invalid_name"],
    [{ email: "ana@example.com", name: "a".repeat(121) }, "invalid_name"],
    [{ email: "ana", name: "Ana" }, "invalid_email"],
    [{ email: { contains: "a" }, name: "Ana" }, "invalid_email"],
    [null, "invalid_name"],
  ])("refuses %j", async (body, error) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("refuses an email that already has an account, however it is capitalised", async () => {
    db.user.findMany.mockResolvedValue([{ email: "Ana@Example.com" }]);
    const res = await create({ email: "ana@example.com", name: "Ana" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "user_exists" });
    expect(db.user.findMany.mock.calls[0][0].where).toEqual({ email: { equals: "ana@example.com", mode: "insensitive" } });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("does not confuse an underscore with another character", async () => {
    db.user.findMany.mockResolvedValue([{ email: "anaxp@example.com" }]);
    expect((await create({ email: "ana_p@example.com", name: "Ana" })).status).toBe(201);
  });

  it("answers the same when another request created it first", async () => {
    db.user.create.mockRejectedValue({ code: "P2002" });
    expect((await create({ email: "ana@example.com", name: "Ana" })).status).toBe(409);
  });

  it("is only for admins", async () => {
    session.mockResolvedValue(null);
    expect((await create({ email: "ana@example.com", name: "Ana" })).status).toBe(401);
    session.mockResolvedValue({ user: { id: "tripper" } });
    db.user.findUnique.mockResolvedValue({ id: "tripper", roles: ["TRIPPER"] });
    expect((await create({ email: "ana@example.com", name: "Ana" })).status).toBe(403);
    expect(db.user.create).not.toHaveBeenCalled();
  });
});
