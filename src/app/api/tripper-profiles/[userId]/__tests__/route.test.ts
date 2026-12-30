import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  tripperProfile: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  tripperProfileVersion: { findFirst: vi.fn() },
  user: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
const isStored = vi.hoisted(() => vi.fn());
vi.mock("@/lib/upload/mediaStores", () => ({ mediaBlobExists: isStored }));

import { getServerSession } from "next-auth";
import { OWNER_ID, completeContent, image, video } from "@/lib/tripper-profile/__tests__/fixture";
import { GET, PUT } from "../route";

const props = { params: Promise.resolve({ userId: OWNER_ID }) };
const url = `http://localhost/api/tripper-profiles/${OWNER_ID}`;
const get = () => GET(new NextRequest(url), props);
const put = (body: unknown) =>
  PUT(new NextRequest(url, { body: JSON.stringify(body), method: "PUT" }), props);

const ACCOUNT = {
  availableTypes: ["solo"], avatarUrl: "https://photos.example/ana", bio: "Hola", destinations: [], heroImage: null,
  locale: "es", location: "Mendoza", name: "Ana", nickname: null, socialLinks: [], tripperProfile: null,
};
let rolesById: Record<string, string[]>;

function signIn(id: string | null) {
  vi.mocked(getServerSession).mockResolvedValue(id ? { user: { id } } : null);
}

beforeEach(() => {
  vi.resetAllMocks();
  rolesById = {
    admin: ["TRAVELER", "ADMIN"], [OWNER_ID]: ["TRAVELER", "TRIPPER"], other: ["TRAVELER", "TRIPPER"],
  };
  signIn(OWNER_ID);
  isStored.mockResolvedValue(true);
  db.$transaction.mockImplementation(async (run) => run(db));
  db.tripperProfileVersion.findFirst.mockResolvedValue(null);
  db.user.findUnique.mockImplementation(async ({ select, where }) => {
    if (select.roles) return rolesById[where.id] ? { roles: rolesById[where.id] } : null;
    return where.id === OWNER_ID ? ACCOUNT : null;
  });
  db.tripperProfile.findUnique.mockResolvedValue(null);
  db.tripperProfile.updateMany.mockResolvedValue({ count: 1 });
});

describe("who can read or change a draft", () => {
  const save = () => put({ content: completeContent(), revision: 3 });

  it.each([
    ["a signed-out visitor", null, 401],
    ["another Tripper", "other", 403],
    ["a deleted account", "ghost", 403],
  ])("refuses %s", async (_who, id, status) => {
    signIn(id);
    expect((await get()).status).toBe(status);
    expect((await save()).status).toBe(status);
    expect(db.tripperProfile.findUnique).not.toHaveBeenCalled();
    expect(db.tripperProfile.updateMany).not.toHaveBeenCalled();
  });

  it("refuses the owner while they are not a Tripper", async () => {
    rolesById[OWNER_ID] = ["TRAVELER"];
    expect((await get()).status).toBe(403);
    expect((await save()).status).toBe(403);
  });

  it("lets an admin prepare the profile of someone who is not a Tripper", async () => {
    rolesById[OWNER_ID] = ["TRAVELER"];
    signIn("admin");
    expect((await get()).status).toBe(200);
    expect((await save()).status).toBe(200);
    expect(db.tripperProfile.updateMany.mock.calls[0][0].data.draftUpdatedById).toBe("admin");
  });
});

describe("while a version waits for review", () => {
  const save = () => put({ content: completeContent(), revision: 3 });

  beforeEach(() => db.tripperProfileVersion.findFirst.mockResolvedValue({ id: "version_1" }));

  it("refuses the Tripper's changes and undoes the write", async () => {
    let isUndone = false;
    db.$transaction.mockImplementation(async (run) =>
      run(db).catch((error: unknown) => {
        isUndone = true;
        throw error;
      }),
    );
    const res = await save();
    expect(res.status).toBe(423);
    expect((await res.json()).error).toBe("profile_in_review");
    expect(isUndone).toBe(true);
    expect(db.tripperProfileVersion.findFirst.mock.calls[0][0].where).toEqual({
      profile: { userId: OWNER_ID }, status: "PENDING_REVIEW",
    });
    // Looks only after taking the row, so a submit at the same moment cannot slip in between.
    expect(db.tripperProfile.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      db.tripperProfileVersion.findFirst.mock.invocationCallOrder[0],
    );
  });

  it("lets an admin correct it", async () => {
    signIn("admin");
    expect((await save()).status).toBe(200);
  });
});

describe("GET", () => {
  it("starts a first draft from the account", async () => {
    const body = await (await get()).json();
    expect(body).toMatchObject({
      content: { bio: { body: { en: "", es: "Hola" } }, city: "Mendoza", name: "Ana" },
      revision: 0, savedAt: null, status: "DRAFT",
    });
  });

  it("returns the saved draft with its review state", async () => {
    db.tripperProfile.findUnique.mockResolvedValue({
      draft: completeContent(), draftRevision: 5, draftUpdatedAt: new Date("2026-12-22T10:00:00Z"), draftUpdatedById: "admin",
      versions: [
        { decidedAt: new Date("2026-12-21T10:00:00Z"), id: "v2", reviewNote: "Otra foto", revision: 4, status: "CHANGES_REQUESTED" },
        { decidedAt: new Date("2026-12-01T10:00:00Z"), id: "v1", reviewNote: null, revision: 2, status: "APPROVED" },
      ],
    });
    expect(await (await get()).json()).toEqual({
      content: completeContent(), hasUnsubmittedChanges: true, publishedAt: "2026-12-01T10:00:00.000Z",
      reviewNote: "Otra foto", revision: 5, savedAt: "2026-12-22T10:00:00.000Z", savedBy: "randomtrip",
      status: "CHANGES_REQUESTED", waitingVersionId: null,
    });
  });

  it("says who saved last and which version waits for review", async () => {
    db.tripperProfile.findUnique.mockResolvedValue({
      draft: completeContent(), draftRevision: 5, draftUpdatedAt: new Date(), draftUpdatedById: OWNER_ID,
      versions: [{ decidedAt: null, id: "v3", reviewNote: null, revision: 5, status: "PENDING_REVIEW" }],
    });
    expect(await (await get()).json()).toMatchObject({ savedBy: "owner", status: "PENDING_REVIEW", waitingVersionId: "v3" });
  });

  it("answers 404 for an account that does not exist", async () => {
    signIn("admin");
    db.user.findUnique.mockImplementation(async ({ where }) => (where.id === "admin" ? { roles: ["ADMIN"] } : null));
    expect((await get()).status).toBe(404);
  });
});

describe("PUT", () => {
  it("creates the draft on the first save", async () => {
    const res = await put({ content: completeContent(), revision: 0 });
    expect(await res.json()).toEqual({ revision: 1, savedAt: expect.any(String) });
    expect(db.tripperProfile.create.mock.calls[0][0].data).toMatchObject({
      draft: completeContent(), draftRevision: 1, draftUpdatedById: OWNER_ID, userId: OWNER_ID,
    });
  });

  it("saves over the revision the editor started from", async () => {
    expect((await (await put({ content: completeContent(), revision: 3 })).json()).revision).toBe(4);
    expect(db.tripperProfile.updateMany.mock.calls[0][0].where).toEqual({ draftRevision: 3, userId: OWNER_ID });
  });

  it("refuses to overwrite a newer change", async () => {
    db.tripperProfile.updateMany.mockResolvedValue({ count: 0 });
    const res = await put({ content: completeContent(), revision: 3 });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("draft_conflict");
  });

  it("refuses a second first save", async () => {
    db.tripperProfile.create.mockRejectedValue({ code: "P2002" });
    expect((await put({ content: completeContent(), revision: 0 })).status).toBe(409);
  });

  it("returns each field over its limit and stores nothing", async () => {
    const content = { ...completeContent(), name: "a".repeat(41) };
    const res = await put({ content, revision: 3 });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "invalid_profile", issues: [{ code: "too_long", path: "name" }] });
    expect(db.tripperProfile.updateMany).not.toHaveBeenCalled();
  });

  it("refuses the account photo: changing it later would break a submitted copy", async () => {
    const content = completeContent();
    content.portrait.url = ACCOUNT.avatarUrl;
    expect((await put({ content, revision: 3 })).status).toBe(422);
  });

  it("refuses a photo or video that was never uploaded", async () => {
    isStored.mockImplementation(async (key: string) => !key.includes("never"));
    const content = completeContent();
    content.cover.url = image("never");
    content.gallery = [{ caption: { en: "", es: "Ruta" }, id: "g", kind: "video", url: video("never") }];
    const res = await put({ content, revision: 3 });
    expect(res.status).toBe(422);
    expect((await res.json()).issues).toEqual([
      { code: "invalid", path: "cover.url" },
      { code: "invalid", path: "gallery.0.url" },
    ]);
    expect(isStored).toHaveBeenCalledWith(`${OWNER_ID}/tripper-profile/never.webp`, "tripper-profile");
    expect(db.tripperProfile.updateMany).not.toHaveBeenCalled();
  });

  it("only looks up files the saved draft did not have", async () => {
    db.user.findUnique.mockImplementation(async ({ select }) =>
      select.roles ? { roles: ["TRIPPER"] } : { ...ACCOUNT, tripperProfile: { draft: completeContent() } },
    );
    expect((await put({ content: completeContent(), revision: 3 })).status).toBe(200);
    expect(isStored).not.toHaveBeenCalled();
  });

  it.each([{}, { content: completeContent() }, { content: completeContent(), revision: -1 }, { content: completeContent(), revision: "3" }])(
    "refuses a save that does not say which revision it started from",
    async (body) => {
      expect((await put(body)).status).toBe(400);
    },
  );

  it("never writes the public URL", async () => {
    await put({ content: { ...completeContent(), slug: "new-url" }, revision: 3 });
    expect(JSON.stringify(db.tripperProfile.updateMany.mock.calls[0][0].data)).not.toContain("new-url");
  });
});
