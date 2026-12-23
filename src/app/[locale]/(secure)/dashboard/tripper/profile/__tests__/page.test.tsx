import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const gate = vi.hoisted(() => ({ open: false }));
const getProfileDraft = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: vi.fn(),
}));
vi.mock("next-auth", () => ({
  getServerSession: async () => ({ user: { id: "owner_1", roles: ["TRIPPER"] } }),
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/constants/TRIPPER_PROFILE_EDITOR_OPEN", () => ({
  get TRIPPER_PROFILE_EDITOR_OPEN() {
    return gate.open;
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: async () => ({ tripperSlug: "ana" }) } } }));
vi.mock("@/lib/db/tripper-queries", () => ({
  getTripperPublishedBlogs: async () => [
    { category: "Viajes", href: "/blog/una-mesa", id: "post_1", image: "/a.jpg", title: "Una mesa" },
  ],
}));
vi.mock("@/lib/tripper-profile/drafts.server", () => ({ getProfileDraft }));

import TripperProfileEditorPage from "../page";

const open = (locale: string) => TripperProfileEditorPage({ params: Promise.resolve({ locale }) });

beforeEach(() => {
  gate.open = false;
  getProfileDraft.mockReset();
});

describe("Tripper profile editor page", () => {
  it.each(["es", "en"])("does not exist for a Tripper yet (%s)", async (locale) => {
    await expect(open(locale)).rejects.toThrow("NOT_FOUND");
    expect(getProfileDraft).not.toHaveBeenCalled();
  });

  it("will open the signed-in Tripper's draft, with stories known by the post's id", async () => {
    gate.open = true;
    const draft = { revision: 4 };
    getProfileDraft.mockResolvedValue(draft);
    const page = (await open("es")) as ReactElement<Record<string, unknown>>;
    expect(getProfileDraft).toHaveBeenCalledWith("owner_1");
    expect(page.props).toMatchObject({
      initial: draft,
      slug: "ana",
      stories: [{ href: "/blog/una-mesa", id: "post_1" }],
      userId: "owner_1",
    });
  });
});
