import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminUserEditPageDict } from "@/lib/types/dictionary";
import { AdminUserEditPageClient } from "../AdminUserEditPageClient";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "es" }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/app/admin/user-edit/RoleAccessPanel", () => ({
  RoleAccessPanel: (props: {
    referralCommissionError: boolean;
    referralCommissionPct: string;
    onReferralCommissionChange: (value: string) => void;
  }) => (
    <div>
      <output data-testid="pct">{props.referralCommissionPct}</output>
      <output data-testid="error">{String(props.referralCommissionError)}</output>
      {["8", "0", "150", "5"].map((v) => (
        <button data-testid={"set-" + v} key={v} onClick={() => props.onReferralCommissionChange(v)} />
      ))}
    </div>
  ),
}));
vi.mock("@/components/app/admin/user-edit/PriceOverrideGrid", () => ({ PriceOverrideGrid: () => null }));

const copy = es.adminUsers.editPage as unknown as AdminUserEditPageDict;
let container: HTMLDivElement;
let root: Root;
const fetchMock = vi.fn();

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const mount = (referralCommission: number | null) =>
  act(() =>
    root.render(
      <AdminUserEditPageClient
        copy={copy}
        locale="es"
        user={{ commission: null, referralCommission, id: "u1", name: "Rosa", roles: ["TRAVELER", "TRIPPER"], tripperPriceOverrides: null, tripperSlug: null }}
      />,
    ),
  );
const q = (id: string) => container.querySelector<HTMLElement>('[data-testid="' + id + '"]')!;
const saveButton = () => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(copy.save))!;
const payload = () => JSON.parse(fetchMock.mock.calls[0][1].body);
async function save() {
  await act(async () => {
    saveButton().click();
    await Promise.resolve();
  });
}

it("pre-fills the default for a Tripper who has no rate, and the stored whole percent otherwise", () => {
  mount(null);
  expect(q("pct").textContent).toBe("5");
  act(() => root.unmount());
  root = createRoot(container);
  mount(0.1);
  expect(q("pct").textContent).toBe("10");
});

it("sends the new percent, validated like the commission field", async () => {
  mount(null);
  act(() => q("set-8").click());
  await save();
  expect(payload().referralCommission).toBe(8);
});

it("sends an explicit 0", async () => {
  mount(null);
  act(() => q("set-0").click());
  await save();
  expect(payload().referralCommission).toBe(0);
});

it("does not send the referral commission when it did not change, so null stays the default", async () => {
  mount(null);
  act(() => q("set-8").click());
  act(() => q("set-5").click());
  expect(saveButton().disabled).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("blocks saving an out-of-range value and flags it", () => {
  mount(null);
  act(() => q("set-150").click());
  expect(q("error").textContent).toBe("true");
  expect(saveButton().disabled).toBe(true);
});

it("has the label and hint in both languages, with no fixed rate in the text", () => {
  for (const d of [es.adminUsers.editPage.rolesPanel, en.adminUsers.editPage.rolesPanel]) {
    expect(d.referralCommissionLabel).toBeTruthy();
    expect(d.referralCommissionHint).not.toMatch(/\d/);
  }
});
