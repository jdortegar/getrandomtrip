import { beforeEach, expect, it, vi } from "vitest";

interface Row { id: string; name: string; tripperSlug: string | null; isActive: boolean }
const { findUnique, cookieStore } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  cookieStore: new Map<string, { value: string }>(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => cookieStore.get(name) }),
}));

import {
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  getAttributionSecret,
  signAttribution,
} from "../attribution";
import {
  pointerForSlug,
  readAttributionSlug,
  readLastSeenTripperSlug,
  resolveSignupReferrerId,
} from "../attribution-server";

let users: Row[];
async function setCookie(name: string, pointer: string) {
  cookieStore.set(name, { value: await signAttribution(pointer, getAttributionSecret(), 60) });
}

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-secret-for-tripper-id");
  cookieStore.clear();
  // Ana moved from "ana" to "ana-lopez", and Pedro took "ana".
  users = [
    { id: "u-ana", name: "Ana", tripperSlug: "ana-lopez", isActive: true },
    { id: "u-pedro", name: "Pedro", tripperSlug: "ana", isActive: true },
  ];
  findUnique.mockReset().mockImplementation(
    async ({ where }: { where: { id?: string; tripperSlug?: string } }) =>
      users.find((u) => (where.id ? u.id === where.id : u.tripperSlug === where.tripperSlug)) ?? null,
  );
});

it("credits the signup to the original Tripper after a URL change, even if someone took the old URL", async () => {
  await setCookie(GRT_TRIPPER_FIRST_COOKIE, "id_u-ana");
  expect(await resolveSignupReferrerId(undefined)).toBe("u-ana");
});

it("reads the landing and last-seen cookies as the current URL", async () => {
  await setCookie(GRT_TRIPPER_COOKIE, "id_u-ana");
  await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "id_u-ana");
  expect(await readAttributionSlug()).toBe("ana-lopez");
  expect(await readLastSeenTripperSlug()).toBe("ana-lopez");
});

it("falls back to the last-seen Tripper when the first is inactive", async () => {
  users[0].isActive = false;
  await setCookie(GRT_TRIPPER_FIRST_COOKIE, "id_u-ana");
  await setCookie(GRT_TRIPPER_LAST_SEEN_COOKIE, "id_u-pedro");
  expect(await resolveSignupReferrerId(undefined)).toBe("u-pedro");
});

it("treats a deleted Tripper's ID as no attribution", async () => {
  await setCookie(GRT_TRIPPER_COOKIE, "id_gone");
  expect(await readAttributionSlug()).toBeNull();
});

it("a database failure hides the landing instead of breaking the page", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  findUnique.mockRejectedValue(new Error("db down"));
  await setCookie(GRT_TRIPPER_COOKIE, "id_u-ana");
  expect(await readAttributionSlug()).toBeNull();
  expect(await pointerForSlug("ana-lopez")).toBe("ana-lopez");
});

it("points a slug at its current owner", async () => {
  expect(await pointerForSlug("ana-lopez")).toBe("id_u-ana");
  expect(await pointerForSlug("nobody")).toBe("nobody");
});
