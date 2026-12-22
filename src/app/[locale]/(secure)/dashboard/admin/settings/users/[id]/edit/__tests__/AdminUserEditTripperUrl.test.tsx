import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import es from "@/dictionaries/es.json";
import type { AdminUserEditPageDict } from "@/lib/types/dictionary";
import { AdminUserEditPageClient } from "../AdminUserEditPageClient";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "es" }),
  useRouter: () => ({ push, refresh: vi.fn() }),
}));

const copy = es.adminUsers.editPage as unknown as AdminUserEditPageDict;
const fetchMock = vi.fn();
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  push.mockReset();
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function mount(tripperSlug: string | null, isTripper = true) {
  act(() =>
    root.render(
      <AdminUserEditPageClient
        copy={copy}
        locale="es"
        user={{
          commission: null,
          id: "u1",
          name: "Ana",
          referralCommission: null,
          roles: isTripper ? ["TRAVELER", "TRIPPER"] : ["TRAVELER"],
          tripperPriceOverrides: null,
          tripperSlug,
        }}
      />,
    ),
  );
}
const input = () => container.querySelector<HTMLInputElement>("#admin-tripper-url")!;
function type(value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const saveButton = () =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(copy.save))!;
async function save() {
  await act(async () => {
    saveButton().click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
const payload = () => JSON.parse(fetchMock.mock.calls[0][1].body);

it("changes a Tripper's URL after warning about shared links", async () => {
  mount("ana");
  expect(container.textContent).not.toContain(copy.tripperUrl.changeWarning);
  type("Ana López ");
  expect(container.textContent).toContain(copy.tripperUrl.changeWarning);
  await save();
  expect(payload().tripperSlug).toBe("ana-lopez");
  expect(push).toHaveBeenCalled();
});

it("presets a URL for a traveler without a warning", async () => {
  mount(null, false);
  type("ana");
  expect(container.textContent).not.toContain(copy.tripperUrl.changeWarning);
  await save();
  expect(payload()).toEqual({ roles: ["TRAVELER"], tripperSlug: "ana" });
});

it("does not let a Tripper's URL be blank", () => {
  mount("ana");
  type("");
  expect(container.textContent).toContain(copy.tripperUrl.required);
  expect(saveButton().disabled).toBe(true);
});

it("shows a taken URL on the field until it is edited", async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: "tripper_slug_taken" }) });
  mount("ana");
  type("pedro");
  await save();
  expect(container.textContent).toContain(copy.tripperUrl.taken);
  expect(push).not.toHaveBeenCalled();
  type("pedro-2");
  expect(container.textContent).not.toContain(copy.tripperUrl.taken);
});
