import { afterEach, beforeEach, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  tripRequest: { findMany: vi.fn(), findFirst: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-auth", () => ({
  getServerSession: async () => ({ user: { email: "buyer@test.com" } }),
}));
import { GET, POST } from "../route";

const logged: unknown[] = [];
beforeEach(() => {
  logged.length = 0;
  for (const method of ["log", "error"] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void logged.push(...args));
  db.user.findUnique.mockResolvedValue({
    id: "buyer",
    email: "buyer@test.com",
    password: "hashed-secret",
    passportNumber: "AAA111222",
  });
  db.tripRequest.findMany.mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

const url = "http://localhost/api/trip-requests";
const post = () =>
  POST(
    new Request(url, {
      method: "POST",
      body: JSON.stringify({ originCity: "private-city" }),
    }) as import("next/server").NextRequest,
  );

it("keeps account data out of the logs when loading trip requests", async () => {
  const response = await GET(new Request(url) as import("next/server").NextRequest);
  expect(response.status).toBe(200);
  expect(JSON.stringify(logged)).not.toMatch(/buyer@test\.com|hashed-secret|AAA111222/);
});

it("keeps account and trip data out of the logs when saving", async () => {
  expect((await post()).status).toBe(400);
  expect(JSON.stringify(logged)).not.toMatch(/buyer@test\.com|private-city/);
});

it("keeps the email out of the logs when the account no longer exists", async () => {
  db.user.findUnique.mockResolvedValue(null);
  expect((await post()).status).toBe(404);
  expect(JSON.stringify(logged)).not.toContain("buyer@test.com");
});
