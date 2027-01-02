import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag, store } = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  store: new Map<string, string>(),
}));

// Behaves like the real cache: JSON values, keyed by key parts and arguments,
// and nothing stored when the read throws.
vi.mock("next/cache", () => ({
  revalidateTag,
  unstable_cache:
    (read: (...args: unknown[]) => Promise<unknown>, keyParts: string[]) =>
    async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args]);
      if (!store.has(key)) store.set(key, JSON.stringify(await read(...args)));
      return JSON.parse(store.get(key)!);
    },
}));

import { cachePublicRead, refreshPublicContent } from "../publicContent";

beforeEach(() => {
  store.clear();
  revalidateTag.mockReset();
  revalidateTag.mockImplementation(() => store.clear());
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("cachePublicRead", () => {
  it("reads once per key and arguments", async () => {
    const read = vi.fn(async (locale: string) => `posts-${locale}`);
    const cached = cachePublicRead("posts", read);

    expect(await cached("es")).toBe("posts-es");
    expect(await cached("es")).toBe("posts-es");
    expect(await cached("en")).toBe("posts-en");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("keeps dates as dates on the first and later reads", async () => {
    const row = {
      nested: [{ at: new Date("2026-12-30T10:00:00.000Z") }],
      none: null,
      text: "2026-12-30T10:00:00.000Z",
    };
    const cached = cachePublicRead("dates", async () => row);

    expect(await cached()).toEqual(row);
    expect(await cached()).toEqual(row);
  });

  it("does not cache a failed read", async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("database down"))
      .mockResolvedValue("ok");
    const cached = cachePublicRead("flaky", read);

    await expect(cached()).rejects.toThrow("database down");
    expect(await cached()).toBe("ok");
  });

  it("always reads fresh data outside the running production server", async () => {
    const read = vi.fn(async () => "fresh");
    const cached = cachePublicRead("fresh", read);

    vi.stubEnv("NODE_ENV", "development");
    await cached();
    await cached();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_RUNTIME", undefined);
    await cached();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    await cached();

    expect(read).toHaveBeenCalledTimes(4);
  });
});

describe("refreshPublicContent", () => {
  it("drops a read that started before the write and finished after it", async () => {
    let finishOldRead = (_value: string) => {};
    const read = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => new Promise((resolve) => (finishOldRead = resolve)))
      .mockResolvedValue("new");
    const cached = cachePublicRead("race", read);

    const oldVisit = cached();
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    refreshPublicContent();
    finishOldRead("old");
    await oldVisit;

    expect(await cached()).toBe("new");
  });

  it("expires public content at once", () => {
    refreshPublicContent();
    expect(revalidateTag).toHaveBeenCalledWith("public-content", { expire: 0 });
  });

  it("never fails the write that called it", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    revalidateTag.mockImplementation(() => {
      throw new Error("no store");
    });
    expect(() => refreshPublicContent()).not.toThrow();
  });
});
