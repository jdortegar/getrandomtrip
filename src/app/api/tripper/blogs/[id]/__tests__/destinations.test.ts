import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({ getServerSession: vi.fn().mockResolvedValue({ user: { id: "t1" } }) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => {
  const prisma = {
    $transaction: vi.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
    blogPost: { findFirst: vi.fn(), update: vi.fn() },
    user: { findUnique: vi.fn().mockResolvedValue({ id: "t1", roles: ["TRIPPER"] }) },
  };
  return { prisma };
});
vi.mock("@/lib/blog/blogRepository", () => ({
  getForEditor: vi.fn(),
  writeTranslationsFromEditor: vi.fn().mockResolvedValue({}),
}));

import { prisma } from "@/lib/prisma";
import { PATCH } from "../route";

const update = vi.mocked(prisma.blogPost.update);
const patch = (body: Record<string, unknown>) =>
  PATCH(new NextRequest("http://localhost/api/tripper/blogs/b1", { body: JSON.stringify(body), method: "PATCH" }), {
    params: Promise.resolve({ id: "b1" }),
  });

beforeEach(() => {
  const date = new Date("2026-01-01");
  const post = {
    authorId: "t1",
    coverUrl: "/a.jpg",
    createdAt: date,
    destinations: [],
    excuseKey: [],
    format: "ARTICLE",
    id: "b1",
    publishedAt: date,
    source: "TRIPPER",
    sourceLocale: "es",
    status: "PUBLISHED",
    tags: [],
    translationRows: [],
    travelType: [],
    updatedAt: date,
  };
  vi.mocked(prisma.blogPost.findFirst).mockResolvedValue(post as never);
  update.mockReset().mockResolvedValue(post as never);
});

it("changes the destinations of a published post without a new review", async () => {
  const response = await patch({ destinations: [{ city: " Salta ", countryCode: "AR" }, { countryCode: "XX" }] });
  expect(response.status).toBe(200);
  expect(update.mock.calls[0]![0].data).toEqual({ destinations: [{ city: "Salta", countryCode: "AR" }] });
});

it("still asks for a review when the content changes too", async () => {
  await patch({ coverUrl: "/b.jpg", destinations: [{ countryCode: "AR" }] });
  expect(update.mock.calls[0]![0].data).toMatchObject({ destinations: [{ countryCode: "AR" }], status: "DRAFT" });
});

it("leaves the destinations alone when they are not sent", async () => {
  await patch({ isActive: false });
  expect(update.mock.calls[0]![0].data).toEqual({ isActive: false });
});
