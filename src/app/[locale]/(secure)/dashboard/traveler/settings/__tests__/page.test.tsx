import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const getUserProfileMe = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { email: "ana@example.com", id: "u1" } }) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db/user-queries", () => ({ getUserProfileMe }));
vi.mock("@/components/app/account/AccountSettingsPanel", () => ({
  AccountSettingsPanel: ({ role }: { role: string }) => <p>private account, {role}</p>,
}));

import TravelerSettingsPage from "../page";

describe("Traveler settings", () => {
  it.each([[["traveler"]], [["traveler", "tripper"]]])("shows only the private account to %j", async (roles) => {
    getUserProfileMe.mockResolvedValue({ roles });
    const html = renderToStaticMarkup(await TravelerSettingsPage({ params: Promise.resolve({ locale: "es" }) }));
    expect(html).toContain("private account, traveler");
    expect(html).not.toContain("TripperViewToggle");
  });
});
