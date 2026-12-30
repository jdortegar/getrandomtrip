import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/dictionaries/es.json";

const requireAdmin = vi.hoisted(() => vi.fn());
const getProfileEditorData = vi.hoisted(() => vi.fn());
const shell = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin }));
vi.mock("@/lib/tripper-profile/editor-data.server", () => ({ getProfileEditorData }));
vi.mock("@/components/app/dashboard/tripper/profile-editor/TripperProfileEditorShell", () => ({
  TripperProfileEditorShell: (props: unknown) => {
    shell(props);
    return null;
  },
}));

import AdminTripperProfilePage from "../page";

const copy = es.tripperProfileReview;
const open = async () =>
  renderToStaticMarkup(await AdminTripperProfilePage({ params: Promise.resolve({ locale: "es", userId: "owner_1" }) }));
const data = (waitingVersionId: string | null) => ({
  initial: { waitingVersionId },
  isTripper: false,
  name: "Ana",
  slug: "",
  stories: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ adminId: "admin", ok: true });
});

describe("Admin profile editor page", () => {
  it("reads nothing for someone who is not an admin", async () => {
    requireAdmin.mockResolvedValue({ ok: false });
    await expect(open()).rejects.toThrow("NOT_FOUND");
    expect(getProfileEditorData).not.toHaveBeenCalled();
  });

  it("does not exist for an unknown account", async () => {
    getProfileEditorData.mockResolvedValue(null);
    await expect(open()).rejects.toThrow("NOT_FOUND");
  });

  it.each([
    ["the queue while it waits for review", "v1", "/dashboard/admin/tripper-profiles", copy.queue.back],
    ["the user otherwise", null, "/dashboard/admin/settings/users/owner_1/edit", copy.backToUser],
  ])("opens that person's profile and goes back to %s", async (_case, waitingVersionId, backHref, label) => {
    getProfileEditorData.mockResolvedValue(data(waitingVersionId));
    const html = await open();
    expect(html).toContain(`href="${backHref}"`);
    expect(html).toContain(label);
    expect(shell).toHaveBeenCalledWith(
      expect.objectContaining({ admin: { backHref, copy, isTripper: false, name: "Ana" }, userId: "owner_1" }),
    );
  });
});
