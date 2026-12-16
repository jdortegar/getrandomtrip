import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import type { AdminPayoutsOverview } from "@/lib/admin/types";
import { CommissionPayoutsListClient } from "../CommissionPayoutsListClient";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
const fetchMock = vi.fn();
const copy = en.adminPages.commissionPayouts;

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

const overview = (over: Partial<AdminPayoutsOverview> = {}): AdminPayoutsOverview => ({
  trippers: [
    { tripperId: "juana", name: "Juana", payableCents: 13100, deductionsCents: 2500, balanceCents: 10600, paidCents: 5000, payoutCount: 1, lastPayoutDate: "2026-11-20T00:00:00.000Z" },
  ],
  noAccount: { count: 0, totalCents: 0 },
  ...over,
});
async function render(res: unknown) {
  fetchMock.mockResolvedValueOnce(res);
  await act(async () => root.render(<CommissionPayoutsListClient copy={copy} locale="en" />));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

it("lists each Tripper with payable total, deductions and balance, and a way to open them", async () => {
  await render({ ok: true, json: async () => overview() });
  const row = host.querySelector("tbody tr")!.textContent ?? "";
  expect(row).toContain("Juana");
  for (const amount of ["$131.00", "$25.00", "$106.00", "$50.00"]) expect(row).toContain(amount);
  expect(host.querySelector("a[href='/en/dashboard/admin/payments/tripper-payouts/juana']")).not.toBeNull();
});

it("says how many payable commissions have nobody to pay", async () => {
  await render({ ok: true, json: async () => overview({ noAccount: { count: 2, totalCents: 21000 } }) });
  expect(host.textContent).toContain("2 commissions worth $210.00");
});

it("shows an empty state and an error state", async () => {
  await render({ ok: true, json: async () => overview({ trippers: [] }) });
  expect(host.textContent).toContain(copy.list.empty);
  act(() => root.unmount());
  root = createRoot(host);
  await render({ ok: false, json: async () => ({ error: "x" }) });
  expect(host.textContent).toContain(copy.list.errorLoad);
});
