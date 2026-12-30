import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  generateUniqueTripperSlug: vi.fn(),
}));
vi.mock("@/lib/tripper-profile/publication.server", () => ({
  announcePreparedProfile: vi.fn(),
}));
vi.mock("@/lib/tripper/proposals.server", () => ({
  checkDirectUpgrade: vi.fn(async () => ({ allowed: true })),
}));

import { getServerSession } from "next-auth";
import { generateUniqueTripperSlug } from "@/lib/db/tripper-queries";
import { prisma } from "@/lib/prisma";
import { announcePreparedProfile } from "@/lib/tripper-profile/publication.server";
import { PATCH } from "../route";

const TRAVELER = ["TRAVELER"];
const TRIPPER = ["TRAVELER", "TRIPPER"];
const update = vi.mocked(prisma.user.update);
let target: { name: string; roles: string[]; tripperSlug: string | null };
let callerRoles: string[];

const patch = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost/api/admin/users/target-1", {
      body: JSON.stringify(body),
      method: "PATCH",
    }),
    { params: Promise.resolve({ id: "target-1" }) },
  );
const written = () => update.mock.calls[0][0].data;

beforeEach(() => {
  vi.clearAllMocks();
  callerRoles = ["ADMIN"];
  target = { name: "Ana", roles: TRIPPER, tripperSlug: "ana" };
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: "admin-1" } });
  vi.mocked(prisma.user.findUnique).mockImplementation(((args: {
    where: { id: string };
  }) =>
    Promise.resolve(
      args.where.id === "admin-1" ? { id: "admin-1", roles: callerRoles } : target,
    )) as never);
  vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
  update.mockResolvedValue({ id: "target-1" } as never);
  vi.mocked(generateUniqueTripperSlug).mockResolvedValue("generated");
});

describe("PATCH /api/admin/users/[id] — public URL", () => {
  it("changes a Tripper's URL", async () => {
    expect((await patch({ roles: TRIPPER, tripperSlug: "ana-2" })).status).toBe(200);
    expect(written().tripperSlug).toBe("ana-2");
  });

  it("presets the URL of someone who is not a Tripper yet", async () => {
    target = { name: "Ana", roles: TRAVELER, tripperSlug: null };
    expect((await patch({ roles: TRAVELER, tripperSlug: "ana" })).status).toBe(200);
    expect(written().tripperSlug).toBe("ana");
  });

  it("uses the sent URL instead of a generated one when promoting", async () => {
    target = { name: "Ana", roles: TRAVELER, tripperSlug: null };
    await patch({ roles: TRIPPER, tripperSlug: "custom" });
    expect(written().tripperSlug).toBe("custom");
    expect(generateUniqueTripperSlug).not.toHaveBeenCalled();
  });

  it("still generates one when promoting without a URL", async () => {
    target = { name: "Ana", roles: TRAVELER, tripperSlug: null };
    await patch({ roles: TRIPPER });
    expect(written().tripperSlug).toBe("generated");
  });

  it("does not touch the URL when it is not sent", async () => {
    await patch({ roles: TRIPPER });
    expect("tripperSlug" in written()).toBe(false);
  });

  it("clears a preset but never leaves a Tripper without a URL", async () => {
    const blocked = await patch({ roles: TRIPPER, tripperSlug: null });
    expect(blocked.status).toBe(400);
    expect(await blocked.json()).toEqual({ error: "tripper_slug_required" });
    expect(update).not.toHaveBeenCalled();

    await patch({ roles: TRAVELER, tripperSlug: null });
    expect(written().tripperSlug).toBeNull();
  });

  it.each(["Ana", "a.b", "-ana", "a--b", 5])("rejects %s", async (tripperSlug) => {
    const res = await patch({ roles: TRIPPER, tripperSlug });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "tripper_slug_invalid" });
    expect(update).not.toHaveBeenCalled();
  });

  it("returns 409 for a URL in use, also when the write loses the race", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({ id: "other" } as never);
    const taken = await patch({ roles: TRIPPER, tripperSlug: "pedro" });
    expect(taken.status).toBe(409);
    expect(update).not.toHaveBeenCalled();

    update.mockRejectedValueOnce({ code: "P2002" });
    const raced = await patch({ roles: TRIPPER, tripperSlug: "pedro" });
    expect(raced.status).toBe(409);
    expect(await raced.json()).toEqual({ error: "tripper_slug_taken" });
  });

  it("is admin-only", async () => {
    callerRoles = TRIPPER;
    expect((await patch({ roles: TRIPPER, tripperSlug: "x" })).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/admin/users/[id] — prepared profile", () => {
  it("announces it only when the person becomes a Tripper, after the role is saved", async () => {
    await patch({ roles: TRIPPER });
    target = { name: "Ana", roles: TRAVELER, tripperSlug: "ana" };
    await patch({ roles: TRAVELER });
    expect(announcePreparedProfile).not.toHaveBeenCalled();

    await patch({ roles: TRIPPER });
    expect(announcePreparedProfile).toHaveBeenCalledExactlyOnceWith("target-1");

    vi.mocked(announcePreparedProfile).mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    update.mockRejectedValueOnce(new Error("db down"));
    await patch({ roles: TRIPPER });
    expect(announcePreparedProfile).not.toHaveBeenCalled();
  });
});
