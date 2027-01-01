import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn(), updateMany: vi.fn() } }));
const invites = vi.hoisted(() => ({ consumeAccessInvite: vi.fn(), grantAccessAndCleanup: vi.fn(), peekAccessInvite: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/accessInviteTokens", () => invites);

import { POST } from "../route";

const PASSWORD = "Montania2026!";
const invite = { email: "ana@example.com", kind: "TRIPPER", ok: true };
const accept = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/tripper-invite/accept", { body: JSON.stringify(body), method: "POST" }));

beforeEach(() => {
  vi.resetAllMocks();
  invites.peekAccessInvite.mockResolvedValue(invite);
  invites.consumeAccessInvite.mockResolvedValue(invite);
  db.user.findUnique.mockResolvedValue({ emailVerified: null, id: "ana", password: null });
  db.user.updateMany.mockResolvedValue({ count: 1 });
});

describe("activating a prepared account", () => {
  it("saves the password, verifies the email and grants the role", async () => {
    const res = await accept({ password: PASSWORD, token: "t" });
    expect(await res.json()).toEqual({ ok: true });
    const { data, where } = db.user.updateMany.mock.calls[0][0];
    expect(where).toEqual({ emailVerified: null, id: "ana", password: null });
    expect(data.emailVerified).toBeInstanceOf(Date);
    expect(await bcrypt.compare(PASSWORD, data.password)).toBe(true);
    expect(invites.grantAccessAndCleanup).toHaveBeenCalledWith("ana", "ana@example.com", "TRIPPER");
  });

  it.each([undefined, "", "short", 12345678, { length: 20 }])("keeps the link alive when the password is %j", async (password) => {
    const res = await accept({ password, token: "t" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ reason: "weak_password" });
    expect(invites.consumeAccessInvite).not.toHaveBeenCalled();
    expect(db.user.updateMany).not.toHaveBeenCalled();
    expect(invites.grantAccessAndCleanup).not.toHaveBeenCalled();
  });

  it.each(["invalid", "expired", "used"])("does nothing with an %s link", async (reason) => {
    invites.peekAccessInvite.mockResolvedValue({ ok: false, reason });
    const res = await accept({ password: PASSWORD, token: "t" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ reason });
    expect(db.user.updateMany).not.toHaveBeenCalled();
  });

  it("does nothing when the link was used or replaced meanwhile", async () => {
    invites.consumeAccessInvite.mockResolvedValue({ ok: false, reason: "used" });
    const res = await accept({ password: PASSWORD, token: "t" });
    expect(await res.json()).toEqual({ reason: "used" });
    expect(db.user.updateMany).not.toHaveBeenCalled();
    expect(invites.grantAccessAndCleanup).not.toHaveBeenCalled();
  });

  it.each([
    ["a password", { emailVerified: new Date(), id: "ana", password: "hash" }],
    ["Google", { emailVerified: new Date(), id: "ana", password: null }],
    ["an unverified sign-up", { emailVerified: null, id: "ana", password: "hash" }],
  ])("never touches the password of an account that already has %s", async (_how, user) => {
    db.user.findUnique.mockResolvedValue(user);
    expect((await accept({ password: PASSWORD, token: "t" })).status).toBe(200);
    expect(db.user.updateMany).not.toHaveBeenCalled();
    expect(invites.grantAccessAndCleanup).toHaveBeenCalled();
  });
});
