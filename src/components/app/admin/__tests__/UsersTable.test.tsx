import { act } from "react";
import { createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UsersTable } from "../UsersTable";
import type { AdminUser } from "../UsersTableRow";
import esCopy from "@/dictionaries/es.json";
import type { MarketingDictionary } from "@/lib/types/dictionary";


(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const copy = esCopy.adminUsers as unknown as MarketingDictionary["adminUsers"];

function user(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    avatarUrl: null,
    commission: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    email: "ana@example.com",
    id: "u1",
    inviteStatus: null,
    name: "Ana",
    roles: ["TRAVELER"],
    tripperSlug: null,
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: Root;

function render(overrides: { error?: string | null; isLoading?: boolean; users?: AdminUser[] } = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <UsersTable
        allSelectableChecked={false}
        bulkSelectedIds={new Set()}
        copy={copy}
        currentUserId={null}
        error={overrides.error ?? null}
        invitingId={null}
        isLoading={overrides.isLoading ?? false}
        locale="es"
        onDelete={vi.fn()}
        onInvite={vi.fn()}
        onToggleBulkSelect={vi.fn()}
        onToggleSelectAll={vi.fn()}
        selectAllRef={createRef<HTMLInputElement>()}
        users={overrides.users ?? [user()]}
      />,
    );
  });
}

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
});

describe("UsersTable — loading overlay and inline error", () => {
  it("sets aria-busy=true and dims when isLoading", () => {
    render({ isLoading: true });
    const panel = container.firstElementChild as HTMLElement;
    expect(panel.getAttribute("aria-busy")).toBe("true");
    expect(panel.className).toContain("pointer-events-none");
  });

  it("sets aria-busy=false when not loading", () => {
    render({ isLoading: false });
    const panel = container.firstElementChild as HTMLElement;
    expect(panel.getAttribute("aria-busy")).toBe("false");
    expect(panel.className).not.toContain("pointer-events-none");
  });

  it("renders an inline role=alert banner when error is set, keeping the table mounted", () => {
    render({ error: "Something broke" });
    const banner = container.querySelector('[role="alert"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain("Something broke");
    expect(container.querySelector("table")).not.toBeNull();
  });

  it("renders no banner when error is null", () => {
    render();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});

describe("UsersTable — public profile shortcut", () => {
  const PROFILE_LINK = 'a[href*="/dashboard/admin/tripper-profiles/"]';

  it("opens a Tripper's public profile editor from the row", () => {
    render({ users: [user({ roles: ["TRAVELER", "TRIPPER"] })] });
    const link = container.querySelector(PROFILE_LINK);
    expect(link?.getAttribute("href")).toBe("/es/dashboard/admin/tripper-profiles/u1");
    expect(link?.getAttribute("aria-label")).toBe(copy.editPage.publicProfile.cta);
  });

  it("does not show the shortcut for someone who is not a Tripper", () => {
    render({ users: [user(), user({ id: "u2", roles: ["TRAVELER", "ADMIN"] })] });
    expect(container.querySelector(PROFILE_LINK)).toBeNull();
    expect(container.querySelectorAll('a[href$="/edit"]')).toHaveLength(2);
  });
});

describe("UsersTable — accounts an admin prepared", () => {
  const titles = () => [...container.querySelectorAll("tbody [aria-label]")].map((el) => el.getAttribute("aria-label"));

  it("offers the activation link and the profile, and says the person was not invited yet", () => {
    render({ users: [user({ isAwaitingActivation: true })] });
    expect(titles()).toEqual(expect.arrayContaining([copy.invite.activate, copy.editPage.publicProfile.cta]));
    expect(container.textContent).toContain(copy.inviteStatus.notSent);
  });

  it("can send the link again, also if an admin gave the role by hand", () => {
    render({ users: [user({ inviteStatus: "expired", isAwaitingActivation: true, roles: ["TRAVELER", "TRIPPER"] })] });
    expect(titles()).toContain(copy.invite.resend);
    expect(container.textContent).toContain(copy.inviteStatus.expired);
  });

  it("changes nothing for a traveler with their own access", () => {
    render({ users: [user()] });
    expect(titles()).toContain(copy.invite.inviteTripper);
    expect(titles()).not.toContain(copy.editPage.publicProfile.cta);
    expect(container.textContent).not.toContain(copy.inviteStatus.notSent);
  });

  it("does not invite a Tripper who already has their own access", () => {
    render({ users: [user({ roles: ["TRAVELER", "TRIPPER"] })] });
    expect(titles()).not.toContain(copy.invite.inviteTripper);
  });
});
