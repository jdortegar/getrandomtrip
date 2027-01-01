import { expect, it, vi } from "vitest";
import { getTripperBySlug } from "@/lib/db/tripper-queries";
import Page, { generateMetadata } from "../page";

// React only memoizes `cache()` inside a server render, so stand in for one request.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(load: (key: string) => T) => {
    const results = new Map<string, T>();
    return (key: string) => {
      if (!results.has(key)) results.set(key, load(key));
      return results.get(key) as T;
    };
  },
}));
vi.mock("@/lib/db/tripper-queries", () => ({
  getTripperBySlug: vi.fn(async () => ({
    status: "ok",
    tripper: { id: "tripper-1", name: "Alex", tripperSlug: "alex" },
  })),
  getTripperExperiencesByTypeAndLevel: vi.fn(async () => ({})),
}));

// Two simultaneous lookups make Prisma batch them in a transaction that fails
// when the database takes more than 2 seconds to accept a connection.
it("looks the Tripper up once for the metadata and the page", async () => {
  const props = { params: Promise.resolve({ locale: "es", tripper: "alex" }) };

  const [metadata] = await Promise.all([generateMetadata(props), Page(props)]);

  expect(metadata.title).toContain("Alex");
  expect(getTripperBySlug).toHaveBeenCalledExactlyOnceWith("alex");
});
