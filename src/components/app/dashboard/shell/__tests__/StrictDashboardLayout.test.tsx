import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { id: "u1", roles: ["TRIPPER"] } }) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));
vi.mock("@/components/app/dashboard/shell/DashboardRoleShell", () => ({ DashboardRoleShell: () => null }));

import { StrictDashboardLayout } from "../StrictDashboardLayout";

const open = (roles: string[]) => {
  findUnique.mockResolvedValue({ id: "u1", roles });
  return StrictDashboardLayout({ children: null, locale: "es", requiredRole: "tripper" });
};

beforeEach(() => findUnique.mockReset());

describe("Tripper dashboard, by the roles stored in the database", () => {
  it.each([
    [["TRAVELER"], "/dashboard/traveler"],
    [["TRAVELER", "ADMIN"], "/dashboard/admin"],
  ])("sends %j away, whatever the session says", async (roles, path) => {
    await expect(open(roles)).rejects.toThrow(`REDIRECT ${path}`);
  });

  it.each([[["TRAVELER", "TRIPPER"]], [["TRIPPER", "ADMIN"]]])("opens for %j", async (roles) => {
    await expect(open(roles)).resolves.toBeTruthy();
  });
});
