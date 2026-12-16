import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const requireAdmin = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin }));
const svc = vi.hoisted(() => ({
  listAdminProposals: vi.fn(),
  approveProposal: vi.fn(),
  rejectProposal: vi.fn(),
  resendProposalInvite: vi.fn(),
}));
vi.mock("@/lib/tripper/proposal-decisions.server", () => svc);

import { GET } from "../route";
import { POST as approve } from "../[id]/approve/route";
import { POST as reject } from "../[id]/reject/route";
import { POST as resend } from "../[id]/resend/route";

const props = { params: Promise.resolve({ id: "p1" }) };
const req = () => new Request("http://localhost/x", { method: "POST" }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  requireAdmin.mockResolvedValue({ ok: true, adminId: "admin-1" });
});

describe("admin only", () => {
  it.each([
    ["list", () => GET()],
    ["approve", () => approve(req(), props)],
    ["reject", () => reject(req(), props)],
    ["resend", () => resend(req(), props)],
  ])("%s rejects a non-admin and touches nothing", async (_n, call) => {
    requireAdmin.mockResolvedValue({
      ok: false,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const res = await call();
    expect(res.status).toBe(403);
    for (const fn of Object.values(svc)) expect(fn).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/tripper-proposals", () => {
  it("returns the pending proposals", async () => {
    svc.listAdminProposals.mockResolvedValue([{ id: "p1" }]);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ proposals: [{ id: "p1" }] });
  });
});

describe("approve", () => {
  it("approves with the admin id", async () => {
    svc.approveProposal.mockResolvedValue({ ok: true });
    const res = await approve(req(), props);
    expect(res.status).toBe(200);
    expect(svc.approveProposal).toHaveBeenCalledWith("p1", "admin-1");
  });

  it.each([
    ["not_found", 404],
    ["already_decided", 409],
    ["already_tripper", 409],
    ["email_failed", 502],
  ])("maps %s to %i", async (reason, status) => {
    svc.approveProposal.mockResolvedValue({ ok: false, reason });
    const res = await approve(req(), props);
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(reason);
  });
});

describe("reject", () => {
  it("rejects with the admin id", async () => {
    svc.rejectProposal.mockResolvedValue({ ok: true });
    expect((await reject(req(), props)).status).toBe(200);
    expect(svc.rejectProposal).toHaveBeenCalledWith("p1", "admin-1");
  });

  it("answers 409 on a second click", async () => {
    svc.rejectProposal.mockResolvedValue({ ok: false, reason: "already_decided" });
    expect((await reject(req(), props)).status).toBe(409);
  });
});

describe("resend", () => {
  it("resends", async () => {
    svc.resendProposalInvite.mockResolvedValue({ ok: true });
    expect((await resend(req(), props)).status).toBe(200);
    expect(svc.resendProposalInvite).toHaveBeenCalledWith("p1");
  });

  it.each([
    ["not_approved", 409],
    ["email_failed", 502],
  ])("maps %s to %i", async (reason, status) => {
    svc.resendProposalInvite.mockResolvedValue({ ok: false, reason });
    expect((await resend(req(), props)).status).toBe(status);
  });
});
