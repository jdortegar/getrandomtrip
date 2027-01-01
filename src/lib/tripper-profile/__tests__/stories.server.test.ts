import { beforeEach, describe, expect, it, vi } from "vitest";

const listPublished = vi.hoisted(() => vi.fn());
const getTripperPublishedBlogs = vi.hoisted(() => vi.fn());
vi.mock("@/lib/blog/blogRepository", () => ({ listPublished }));
vi.mock("@/lib/db/tripper-queries", () => ({ getTripperPublishedBlogs }));

import { getEditorialStories, getTripperStories } from "../stories.server";

const post = (id: string, author: string) => ({ author: { id: author, name: author }, coverUrl: "/x.jpg", id, slug: `s-${id}`, tags: [], title: id });

beforeEach(() => vi.resetAllMocks());

describe("profile stories", () => {
  it("picks up to three recent posts by different authors, each with its own byline", async () => {
    listPublished.mockResolvedValue([post("1", "Ana"), post("2", "Ana"), post("3", "Luis"), post("4", "Eva")]);
    const stories = await getEditorialStories("en");
    expect(new Set(stories.map(({ author }) => author))).toEqual(new Set(["Ana", "Luis", "Eva"]));
    expect(stories[0]!.href).toBe("/en/blog/s-1");
  });

  it("shows none if they cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    listPublished.mockRejectedValue(new Error("down"));
    expect(await getEditorialStories("es")).toEqual([]);
  });

  it("links the Tripper's own posts in the language of the page", async () => {
    getTripperPublishedBlogs.mockResolvedValue([{ category: "Mesa", href: "/blog/a", id: "a", image: "/a.jpg", title: "A", destinations: [{ city: "Salta", countryCode: "AR" }] }]);
    expect((await getTripperStories("t1", "en"))[0]).toMatchObject({
      destinations: [{ city: "Salta", countryCode: "AR" }],
      href: "/en/blog/a",
      imageUrl: "/a.jpg",
    });
  });
});
