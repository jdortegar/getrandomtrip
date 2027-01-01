import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/lib/prisma", () => ({
  prisma: {
    experience: { findMany: async () => [{ level: "essenza", type: ["Solo"] }] },
    user: { findUnique: async () => ({ name: "Ana", roles: ["TRIPPER"], tripperSlug: "ana" }) },
  },
}));
vi.mock("@/lib/blog/blogRepository", () => ({
  listPublished: async () => [{ author: { id: "t2", name: "Luis" }, coverUrl: "/b.jpg", id: "post_2", slug: "otra", tags: [], title: "Otra" }],
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  getTripperPublishedBlogs: async () => [
    { category: "Viajes", href: "/blog/una-mesa", id: "post_1", image: "/a.jpg", title: "Una mesa" },
  ],
}));
vi.mock("@/lib/tripper-profile/drafts.server", () => ({ getProfileDraft }));

import TripperProfileEditorPage from "../page";

const open = (locale: string) => TripperProfileEditorPage({ params: Promise.resolve({ locale }) });

beforeEach(() => {
  getProfileDraft.mockReset();
});

describe("Tripper profile editor page", () => {
  it("opens the signed-in Tripper's draft, with the stories and types its page will show", async () => {
    const draft = { revision: 4 };
    getProfileDraft.mockResolvedValue(draft);
    const page = (await open("es")) as ReactElement<Record<string, unknown>>;
    expect(getProfileDraft).toHaveBeenCalledWith("owner_1");
    expect(page.props).toMatchObject({
      editorialStories: [{ author: "Luis", id: "post_2" }],
      initial: draft,
      offeredTypes: ["solo"],
      slug: "ana",
      stories: [{ href: "/blog/una-mesa", id: "post_1" }],
      userId: "owner_1",
    });
  });
});
