import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminBookingCommission } from "@/lib/admin/types";
import { BookingCostsSection } from "../BookingCostsSection";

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

const commission = (over: Partial<AdminBookingCommission> = {}): AdminBookingCommission => ({
  state: "PENDING_CALCULATION",
  costs: {
    passedOnTaxesUsd: null, transportationUsd: null, hotelUsd: null, activitiesUsd: null, extrasUsd: null,
    internalNotes: null, final: false, finalizedAt: null, finalizedByName: null,
  },
  amountChargedUsd: 1100, refundsUsd: 0, refundNotRecorded: false, netSalesUsd: null, marginUsd: null,
  stripeFee: { status: "SETTLED", amountUsd: 20, manualUsd: null },
  commissionPaid: false,
  beneficiaries: [
    { role: "LANDING", tripperName: "Pedro", rate: 0.15, baseKind: "MARGIN", baseUsd: null, amountUsd: null, state: "PENDING_CALCULATION", reason: null },
    { role: "LINKED", tripperName: "Juana", rate: 0.02, baseKind: "NET_SALES", baseUsd: null, amountUsd: null, state: "PENDING_CALCULATION", reason: null },
  ],
  ...over,
});
const finalCommission = (): AdminBookingCommission =>
  commission({
    state: "CALCULATED", netSalesUsd: 1000, marginUsd: 250,
    costs: {
      passedOnTaxesUsd: 100, transportationUsd: 300, hotelUsd: 300, activitiesUsd: 100, extrasUsd: 30,
      internalNotes: "note", final: true, finalizedAt: "2026-12-16T10:00:00.000Z", finalizedByName: "Ana",
    },
    beneficiaries: [
      { role: "LANDING", tripperName: "Pedro", rate: 0.15, baseKind: "MARGIN", baseUsd: 250, amountUsd: 37.5, state: "CALCULATED", reason: null },
      { role: "LINKED", tripperName: "Juana", rate: 0.02, baseKind: "NET_SALES", baseUsd: 1000, amountUsd: 20, state: "CALCULATED", reason: null },
    ],
  });
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number, body: unknown) => ({ ok: false, status, json: async () => body });

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
async function render(locale: "es" | "en", first: unknown) {
  fetchMock.mockResolvedValueOnce(first);
  const copy = (locale === "en" ? en : es).adminTripFulfillment.commission;
  await act(async () => root.render(<BookingCostsSection copy={copy} locale={locale} tripId="t1" />));
  await flush();
}
const input = (name: RegExp) => {
  const label = [...host.querySelectorAll("label")].find((l) => name.test(l.textContent ?? ""));
  return host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${CSS.escape(label?.getAttribute("for") ?? "x")}`)!;
};
const button = (name: RegExp) => [...host.querySelectorAll("button")].find((b) => name.test(b.textContent ?? ""))!;
async function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); await Promise.resolve(); });

it("loads the costs from the admin endpoint and shows empty fields as empty, not 0", async () => {
  await render("en", ok({ commission: commission() }));
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/trip-requests/t1/costs", expect.anything());
  expect(input(/^Hotel/).value).toBe("");
  expect(host.textContent).toContain("Pending calculation");
  expect(host.textContent).toContain("Pedro");
});

it("saves a partial set: typed amounts as numbers, empty ones as null", async () => {
  await render("en", ok({ commission: commission() }));
  await type(input(/^Hotel/), "120.50");
  await type(input(/^Passed-on taxes/), "0");
  fetchMock.mockResolvedValueOnce(ok({ commission: commission({ costs: { ...commission().costs, hotelUsd: 120.5, passedOnTaxesUsd: 0 } }) }));
  await click(button(/Save costs/));
  const [url, init] = fetchMock.mock.calls[1];
  expect(url).toBe("/api/admin/trip-requests/t1/costs");
  expect(init.method).toBe("PATCH");
  expect(JSON.parse(init.body)).toMatchObject({ action: "save", hotelUsd: 120.5, passedOnTaxesUsd: 0, transportationUsd: null, extrasUsd: null });
  expect(host.querySelector("[role=status]")?.textContent).toContain("Costs saved.");
});

it("rejects a negative or non-numeric amount before any request, naming the field", async () => {
  await render("en", ok({ commission: commission() }));
  await type(input(/^Hotel/), "-5");
  await click(button(/Save costs/));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(host.querySelector("[role=alert]")?.textContent).toContain("0 or more");
  expect(input(/^Hotel/).getAttribute("aria-invalid")).toBe("true");
  await type(input(/^Hotel/), "abc");
  await click(button(/Save costs/));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("keeps what was typed and shows an error when the save fails", async () => {
  await render("en", ok({ commission: commission() }));
  await type(input(/^Hotel/), "50");
  fetchMock.mockResolvedValueOnce(fail(500, { error: "Internal server error" }));
  await click(button(/Save costs/));
  expect(host.querySelector("[role=alert]")?.textContent).toContain("Could not save");
  expect(input(/^Hotel/).value).toBe("50");
  expect(button(/Save costs/).hasAttribute("disabled")).toBe(false);
});

it("shows a pending state and disables both actions while a save is in flight", async () => {
  await render("en", ok({ commission: commission() }));
  let release!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => { release = r; }));
  await click(button(/Save costs/));
  expect(button(/Saving/).getAttribute("aria-busy")).toBe("true");
  expect(button(/Mark costs as final/).hasAttribute("disabled")).toBe(true);
  await act(async () => release(ok({ commission: commission() })));
});

it("shows a spinner while saving, ignores a second click and allows a retry after a failure", async () => {
  await render("en", ok({ commission: commission() }));
  let release!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => { release = r; }));
  const save = button(/Save costs/);
  await act(async () => {
    save.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    save.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  const saving = button(/Saving/);
  expect(saving.getAttribute("aria-busy")).toBe("true");
  expect(saving.querySelector("svg.animate-spin")).not.toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(async () => release(fail(500, {})));
  expect(button(/Save costs/).getAttribute("aria-busy")).toBe("false");
  expect(button(/Save costs/).querySelector("svg.animate-spin")).toBeNull();
  expect(button(/Save costs/).hasAttribute("disabled")).toBe(false);
});

it("explains which costs are missing when finalizing is refused", async () => {
  await render("en", ok({ commission: commission() }));
  fetchMock.mockResolvedValueOnce(fail(422, { error: "missing_costs", fields: ["hotelUsd", "extrasUsd"] }));
  await click(button(/Mark costs as final/));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body).action).toBe("finalize");
  const alert = host.querySelector("[role=alert]")?.textContent ?? "";
  expect(alert).toContain("Hotel");
  expect(alert).toContain("Extras");
});

it("locks final costs, shows who finalized them and the commissions, and can reopen", async () => {
  await render("en", ok({ commission: finalCommission() }));
  expect(input(/^Hotel/).disabled).toBe(true);
  expect(host.textContent).toContain("Ana");
  expect(host.textContent).toContain("$37.50");
  expect(host.textContent).toContain("$20.00");
  expect(host.textContent).toContain("$1,000.00");
  expect(host.textContent).toContain("Calculated");
  expect(button(/Save costs/)).toBeUndefined();
  fetchMock.mockResolvedValueOnce(ok({ commission: commission({ costs: { ...finalCommission().costs, final: false, finalizedAt: null, finalizedByName: null } }) }));
  await click(button(/Reopen costs/));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ action: "reopen" });
  expect(input(/^Hotel/).disabled).toBe(false);
  expect(host.querySelector("[role=status]")?.textContent).toContain("reopened");
});

it("offers a USD fee field only when Stripe settled in another currency, and sends it", async () => {
  await render("en", ok({ commission: commission() }));
  expect(host.querySelector("#booking-cost-manualFee")).toBeNull();
  act(() => root.unmount());
  root = createRoot(host);
  await render("en", ok({ commission: commission({ stripeFee: { status: "UNSUPPORTED_CURRENCY", amountUsd: null, manualUsd: null } }) }));
  await type(input(/Stripe fee/), "12.30");
  fetchMock.mockResolvedValueOnce(ok({ commission: commission() }));
  await click(button(/Save costs/));
  expect(JSON.parse(fetchMock.mock.calls[2][1].body).stripeFeeManualUsd).toBe(12.3);
});

it("offers the USD fee field while Stripe has not reported the fee, with its own hint", async () => {
  await render("en", ok({ commission: commission({ stripeFee: { status: "PENDING", amountUsd: null, manualUsd: null } }) }));
  expect(input(/Stripe fee/)).toBeTruthy();
  expect(host.textContent).toContain(en.adminTripFulfillment.commission.costs.manualFeePendingHint);
  expect(host.textContent).not.toContain(en.adminTripFulfillment.commission.costs.manualFeeHint);
});

it("shows a refund warning when a refunded status has no recorded amount", async () => {
  await render("en", ok({ commission: commission({ refundNotRecorded: true }) }));
  expect(host.textContent).toContain("no refunded amount was recorded");
});

it("offers a retry when loading fails, and says nothing about costs it does not have", async () => {
  await render("en", fail(500, {}));
  expect(host.querySelector("[role=alert]")?.textContent).toContain("Could not load");
  fetchMock.mockResolvedValueOnce(ok({ commission: commission() }));
  await click(button(/Try again/));
  expect(input(/^Hotel/)).toBeTruthy();
});

it("renders in Spanish", async () => {
  await render("es", ok({ commission: finalCommission() }));
  expect(host.textContent).toContain("Costos de la reserva");
  expect(host.textContent).toContain("Ventas netas");
  expect(host.textContent).toContain("Calculada");
});

it("once a commission was paid, it cannot be reopened and the screen says why", async () => {
  await render("en", ok({ commission: { ...finalCommission(), commissionPaid: true } }));
  expect(button(/Reopen costs/)).toBeUndefined();
  expect(host.textContent).toContain(en.adminTripFulfillment.commission.costs.paidHint);
  expect(input(/^Hotel/).disabled).toBe(true);
});

it("a booking with no paid commission still offers to reopen", async () => {
  await render("en", ok({ commission: finalCommission() }));
  expect(button(/Reopen costs/)).toBeDefined();
  expect(host.textContent).not.toContain(en.adminTripFulfillment.commission.costs.paidHint);
});

it("explains a refusal by the server when a payout landed meanwhile", async () => {
  await render("es", ok({ commission: finalCommission() }));
  fetchMock.mockResolvedValueOnce(fail(409, { error: "commission_paid" }));
  await click(button(/Reabrir/));
  await flush();
  expect(host.textContent).toContain(es.adminTripFulfillment.commission.costs.errors.commissionPaid);
});
