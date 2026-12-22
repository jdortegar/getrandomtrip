import { describe, expect, it, vi } from "vitest";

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
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: async () => null } } }));
vi.mock("@/lib/db/tripper-queries", () => ({
  getTripperPublishedBlogs: async () => [],
  getTripperSettingsExtras: async () => null,
}));

import TripperProfileEditorPage from "../page";

describe("Tripper profile editor page", () => {
  it.each(["es", "en"])("does not exist for a Tripper yet (%s)", async (locale) => {
    await expect(
      TripperProfileEditorPage({ params: Promise.resolve({ locale }) }),
    ).rejects.toThrow("NOT_FOUND");
  });
});
