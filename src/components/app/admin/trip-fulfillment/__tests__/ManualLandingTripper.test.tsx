import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminCommissionFreeze } from "@/lib/admin/types";
import { TripCommissionPanel } from "../TripCommissionPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
const fetchMock = vi.fn();
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const copy = en.adminTripFulfillment.commission;
const trippers = [
  { id: "juana", name: "Juana Perez", tripperSlug: "juana", rate: 0.15 },
  { id: "pedro", name: "Pedro Gomez", tripperSlug: "pedro", rate: 0.12 },
];
const json = (body: unknown, ok = true, status = 200) => ({ ok, status, json: async () => body });
const freeze = (over: Partial<AdminCommissionFreeze> = {}): AdminCommissionFreeze => ({
  frozenAt: "2026-12-16T10:00:00.000Z",
  landing: { id: "juana", name: "Juana Perez", slug: "juana", rate: 0.15 },
  linked: null,
  referrer: null,
  stripeFee: { status: "PENDING", amountUsd: null },
  manual: { at: "2026-12-16T10:00:00.000Z", byName: "Ana Admin" },
  refundsUnconfirmed: false,
  ...over,
});
const urls = () => fetchMock.mock.calls.map((c) => `${c[1]?.method ?? "GET"} ${c[0]}`);
const click = async (label: string | RegExp) => {
  const button = [...host.querySelectorAll("button")].find((b) => (typeof label === "string" ? b.textContent === label : label.test(b.textContent ?? "")));
  if (!button) throw new Error(`no button ${String(label)}`);
  await act(async () => button.click());
};
const render = async (value: AdminCommissionFreeze | null, onChanged = vi.fn(), c = copy) => {
  await act(async () => root.render(<TripCommissionPanel copy={c} freeze={value} locale="en" onChanged={onChanged} paid tripId="t1" />));
  return onChanged;
};

it("a paid booking nobody touched shows no amount and does not read or write any cost", async () => {
  fetchMock.mockResolvedValue(json({ state: "can_set", trippers }));
  await render(null);
  expect(urls()).toEqual(["GET /api/admin/trip-requests/t1/landing-tripper"]);
  expect(host.textContent).not.toContain("$");
  expect(host.textContent).toContain(copy.notFrozen);
  expect(host.textContent).toContain(copy.manual.setButton);
});

it("picks a Tripper from a searchable list and asks for confirmation before saving", async () => {
  fetchMock.mockResolvedValueOnce(json({ state: "can_set", trippers }));
  const onChanged = await render(null);
  await click(copy.manual.setButton);
  expect(host.textContent).toContain("Juana Perez");
  expect(host.textContent).toContain("Pedro Gomez");

  const search = host.querySelector("input[type=search]") as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(search, "pedro");
    search.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(host.textContent).not.toContain("Juana Perez");

  await click(/Pedro Gomez/);
  expect(host.textContent).toContain("Set Pedro Gomez as Landing Tripper?");
  expect(host.textContent).toContain("12%");
  expect(urls()).toEqual(["GET /api/admin/trip-requests/t1/landing-tripper"]); // nothing saved yet

  fetchMock.mockResolvedValue(json({ refundsConfirmed: true }));
  await click(copy.manual.confirm);
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/admin/trip-requests/t1/landing-tripper",
    expect.objectContaining({ method: "PUT", body: JSON.stringify({ tripperId: "pedro" }) }),
  );
  expect(onChanged).toHaveBeenCalled();
});

it("shows a spinner while saving, sends one request on a double click and recovers after a failure", async () => {
  fetchMock.mockResolvedValueOnce(json({ state: "can_set", trippers }));
  await render(null);
  await click(copy.manual.setButton);
  await click(/Juana Perez/);
  let release!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => { release = r; }));
  const confirm = [...host.querySelectorAll("button")].find((b) => b.textContent === copy.manual.confirm)!;
  await act(async () => {
    confirm.click();
    confirm.click();
  });
  const saving = [...host.querySelectorAll("button")].find((b) => b.textContent === copy.manual.saving)!;
  expect(saving.getAttribute("aria-busy")).toBe("true");
  expect(saving.querySelector("svg.animate-spin")).not.toBeNull();
  expect(urls().filter((u) => u.startsWith("PUT"))).toHaveLength(1);
  await act(async () => release(json({ error: "conflict" }, false, 409)));
  const again = [...host.querySelectorAll("button")].find((b) => b.textContent === copy.manual.confirm)!;
  expect(again.getAttribute("aria-busy")).toBe("false");
  expect(again.querySelector("svg.animate-spin")).toBeNull();
  expect(again.hasAttribute("disabled")).toBe(false);
});

it("shows a spinner on the refund retry while it runs", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  await render(freeze({ refundsUnconfirmed: true }));
  let release!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => { release = r; }));
  await click(copy.manual.retryRefunds);
  const retrying = [...host.querySelectorAll("button")].find((b) => b.textContent === copy.manual.retrying)!;
  expect(retrying.getAttribute("aria-busy")).toBe("true");
  expect(retrying.querySelector("svg.animate-spin")).not.toBeNull();
  await act(async () => release(json({ refundsConfirmed: true })));
});

it("cancelling the confirmation saves nothing", async () => {
  fetchMock.mockResolvedValueOnce(json({ state: "can_set", trippers }));
  await render(null);
  await click(copy.manual.setButton);
  await click(/Juana Perez/);
  await click(copy.manual.cancel);
  expect(urls()).toEqual(["GET /api/admin/trip-requests/t1/landing-tripper"]);
});

it("shows a server refusal in words and keeps the confirmation open", async () => {
  fetchMock.mockResolvedValueOnce(json({ state: "can_set", trippers }));
  await render(null);
  await click(copy.manual.setButton);
  await click(/Juana Perez/);
  fetchMock.mockResolvedValue(json({ error: "frozen_at_payment" }, false, 409));
  await click(copy.manual.confirm);
  expect(host.textContent).toContain(copy.manual.errors.frozenAtPayment);
});

it("an unpaid-looking booking offers nothing to set", async () => {
  fetchMock.mockResolvedValue(json({ state: "not_eligible", trippers: [] }));
  await render(null);
  expect(host.textContent).toContain(copy.manual.notEligible);
  expect(host.textContent).not.toContain(copy.manual.setButton);
});

it("shows who set a hand-made record and when, and lets the admin correct or remove it", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  await render(freeze());
  expect(host.textContent).toContain("Set by hand by Ana Admin on");
  expect(host.textContent).toContain(copy.manual.changeButton);
  expect(host.textContent).toContain(copy.manual.removeButton);
});

it("removal asks for confirmation and sends null", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  await render(freeze());
  await click(copy.manual.removeButton);
  expect(host.textContent).toContain(copy.manual.confirmRemoveTitle);
  expect(urls().some((u) => u.startsWith("PUT"))).toBe(false);
  fetchMock.mockResolvedValue(json({ refundsConfirmed: true }));
  await click(copy.manual.confirm);
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/admin/trip-requests/t1/landing-tripper",
    expect.objectContaining({ method: "PUT", body: JSON.stringify({ tripperId: null }) }),
  );
});

it("a record frozen at payment shows no way to change its Landing Tripper and asks nothing", async () => {
  fetchMock.mockResolvedValue(json({ commission: null }));
  await render(freeze({ manual: null }));
  expect(urls().some((u) => u.includes("landing-tripper"))).toBe(false);
  expect(host.textContent).not.toContain(copy.manual.changeButton);
  expect(host.textContent).not.toContain(copy.manual.setButton);
});

it("tells the admin when the refund total is not confirmed and retries it", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  const onChanged = await render(freeze({ refundsUnconfirmed: true }));
  expect(host.textContent).toContain(copy.manual.refundsUnconfirmed);
  fetchMock.mockResolvedValue(json({ refundsConfirmed: true }));
  await click(copy.manual.retryRefunds);
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/trip-requests/t1/landing-tripper/refunds", expect.objectContaining({ method: "POST" }));
  expect(onChanged).toHaveBeenCalled();
});

it("says so when the retry still cannot confirm the refunds", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  await render(freeze({ refundsUnconfirmed: true }));
  fetchMock.mockResolvedValue(json({ refundsConfirmed: false }));
  await click(copy.manual.retryRefunds);
  expect(host.textContent).toContain(copy.manual.refundsStillUnconfirmed);
});

it("explains how to type the fee when Stripe has no payment id", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "can_correct", trippers }) : json({ commission: null }));
  await render(freeze({ stripeFee: { status: "UNSUPPORTED_CURRENCY", amountUsd: null } }));
  expect(host.textContent).toContain(copy.manual.feeByHand);
});

it("locked costs say to reopen them first", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "locked", trippers: [] }) : json({ commission: null }));
  await render(freeze());
  expect(host.textContent).toContain(copy.manual.lockedHint);
  expect(host.textContent).not.toContain(copy.manual.changeButton);
});

it("a paid commission says the Landing Tripper can no longer change, and offers no buttons", async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/landing-tripper") ? json({ state: "commission_paid", trippers: [] }) : json({ commission: null }));
  await render(freeze());
  expect(host.textContent).toContain(copy.manual.paidHint);
  expect(host.textContent).not.toContain(copy.manual.changeButton);
  expect(host.textContent).not.toContain(copy.manual.removeButton);
});

it("has the same copy keys in Spanish", async () => {
  expect(Object.keys(es.adminTripFulfillment.commission.manual).sort()).toEqual(Object.keys(copy.manual).sort());
  expect(Object.keys(es.adminTripFulfillment.commission.manual.errors).sort()).toEqual(Object.keys(copy.manual.errors).sort());
  fetchMock.mockResolvedValue(json({ state: "can_set", trippers }));
  await render(null, vi.fn(), es.adminTripFulfillment.commission);
  expect(host.textContent).toContain(es.adminTripFulfillment.commission.manual.setButton);
});
