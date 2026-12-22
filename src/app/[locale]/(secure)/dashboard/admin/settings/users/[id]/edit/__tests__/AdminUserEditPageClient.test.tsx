import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import es from "@/dictionaries/es.json";
import type { AdminUserEditPageDict } from "@/lib/types/dictionary";
import { AdminUserEditPageClient } from "../AdminUserEditPageClient";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "es" }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/app/admin/user-edit/RoleAccessPanel", () => ({
  RoleAccessPanel: (props: { onTripperChange: (checked: boolean) => void }) => (
    <button data-testid="make-tripper" onClick={() => props.onTripperChange(true)} />
  ),
}));
vi.mock("@/components/app/admin/user-edit/PriceOverrideGrid", () => ({
  PriceOverrideGrid: () => null,
}));

const copy = es.adminUsers.editPage as unknown as AdminUserEditPageDict;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("explains that the referrer must propose the user first", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "referrer_required" }),
    }),
  );
  act(() => {
    root.render(
      <AdminUserEditPageClient
        copy={copy}
        locale="es"
        user={{
          commission: null,
          referralCommission: null,
          id: "u1",
          name: "Ana",
          roles: ["TRAVELER"],
          tripperPriceOverrides: null, tripperSlug: null,
        }}
      />,
    );
  });
  act(() =>
    container
      .querySelector<HTMLButtonElement>('[data-testid="make-tripper"]')!
      .click(),
  );
  const save = Array.from(container.querySelectorAll("button")).find((b) =>
    b.textContent?.includes(copy.save),
  )!;
  await act(async () => {
    save.click();
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(container.textContent).toContain(
    es.tripperProposals.admin.errors.referrer_required,
  );
  expect(container.textContent).not.toContain("referrer_required");
});
