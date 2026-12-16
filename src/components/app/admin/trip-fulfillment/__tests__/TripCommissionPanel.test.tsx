import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminCommissionFreeze } from "@/lib/admin/types";
import { TripCommissionPanel } from "../TripCommissionPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const freeze = (over: Partial<AdminCommissionFreeze> = {}): AdminCommissionFreeze => ({
  frozenAt: "2026-12-15T10:00:00.000Z",
  landing: { id: "p", name: "Pedro", slug: "pedro", rate: 0.15 },
  linked: { id: "j", name: "Juana", slug: "juana", rate: 0.02 },
  referrer: { id: "r", name: "Rosa", slug: "rosa", rate: 0.05 },
  stripeFee: { status: "SETTLED", amountUsd: 12.34 },
  manual: null,
  refundsUnconfirmed: false,
  ...over,
});
function render(locale: "es" | "en", value: AdminCommissionFreeze | null, paid = true) {
  const copy = (locale === "en" ? en : es).adminTripFulfillment.commission;
  act(() => root.render(<TripCommissionPanel copy={copy} freeze={value} locale={locale} paid={paid} />));
  return host.textContent ?? "";
}

it("shows the frozen Trippers, rates and fee in English", () => {
  const text = render("en", freeze());
  expect(text).toContain("Landing Tripper");
  expect(text).toContain("Pedro");
  expect(text).toContain("15%");
  expect(text).toContain("Linked Tripper");
  expect(text).toContain("Juana");
  expect(text).toContain("2%");
  expect(text).toContain("$12.34");
});

it("shows them in Spanish", () => {
  const text = render("es", freeze());
  expect(text).toContain("Tripper de landing");
  expect(text).toContain("Tripper vinculado");
  expect(text).toContain("Comisión de Stripe");
});

it("says no Tripper for a role that was none, and shows a fee of 0 for a free booking", () => {
  const text = render("en", freeze({ landing: null, linked: null, referrer: null, stripeFee: { status: "SETTLED", amountUsd: 0 } }));
  expect(text.match(/No Tripper/g)).toHaveLength(3);
  expect(text).toContain("$0.00");
});

it("keeps a deleted Tripper readable", () => {
  const text = render("en", freeze({ landing: { id: null, name: "Pedro", slug: "pedro", rate: 0.15 } }));
  expect(text).toContain("Pedro");
  expect(text).toContain("Account deleted");
});

it("shows that the fee is pending, in both languages", () => {
  const pending = freeze({ stripeFee: { status: "PENDING", amountUsd: null } });
  expect(render("en", pending)).toContain(en.adminTripFulfillment.commission.feePending);
  expect(render("es", pending)).toContain(es.adminTripFulfillment.commission.feePending);
});

it("explains a fee Stripe settled in another currency instead of showing a number", () => {
  const text = render("en", freeze({ stripeFee: { status: "UNSUPPORTED_CURRENCY", amountUsd: null } }));
  expect(text).toContain(en.adminTripFulfillment.commission.feeUnsupportedCurrency);
});

it("marks a paid booking with no record as paid before the commission system", () => {
  expect(render("en", null)).toContain(en.adminTripFulfillment.commission.notFrozen);
});

it("renders nothing for a booking that is not paid", () => {
  expect(render("en", null, false)).toBe("");
});

it("shows the costs section only for a frozen booking, and keeps the old message otherwise", async () => {
  const { vi } = await import("vitest");
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ commission: null }) });
  vi.stubGlobal("fetch", fetchMock);
  const copy = en.adminTripFulfillment.commission;
  await act(async () => root.render(<TripCommissionPanel copy={copy} freeze={null} locale="en" paid tripId="t1" />));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/trip-requests/t1/costs", expect.anything());
  expect(host.textContent).toContain("paid before the commission system");
  await act(async () => root.render(<TripCommissionPanel copy={copy} freeze={freeze()} locale="en" paid tripId="t1" />));
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/trip-requests/t1/costs", expect.anything());
  vi.unstubAllGlobals();
});

it("shows the referrer with their frozen rate, in both languages", () => {
  const en_ = render("en", freeze());
  expect(en_).toContain(en.adminTripFulfillment.commission.referrerTripper);
  expect(en_).toContain("Rosa");
  expect(en_).toContain("5%");
  expect(render("es", freeze())).toContain(es.adminTripFulfillment.commission.referrerTripper);
});

it("shows an explicit 0% referrer rate, and no Tripper for a booking frozen before referrers existed", () => {
  expect(render("en", freeze({ referrer: { id: "r", name: "Rosa", slug: "rosa", rate: 0 } }))).toContain("0%");
  expect(render("en", freeze({ referrer: null })).match(/No Tripper/g)).toHaveLength(1);
});
