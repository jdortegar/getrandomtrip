import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminPayoutLine, AdminTripperPayouts } from "@/lib/admin/types";
import { CommissionPayoutDetailClient } from "../CommissionPayoutDetailClient";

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
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const line = (over: Partial<AdminPayoutLine>): AdminPayoutLine => ({
  tripRequestId: "trip-aaaaaa",
  role: "LANDING",
  kind: "FIRST",
  tripStatus: "COMPLETED",
  rate: 0.15,
  commissionCents: 10500,
  paidCents: 0,
  owedCents: 10500,
  required: false,
  ...over,
});
const detail = (over: Partial<AdminTripperPayouts> = {}): AdminTripperPayouts =>
  ({
    tripper: { id: "juana", name: "Juana Pérez", email: "juana@example.com" },
    payableCents: 13100,
    deductionsCents: 2500,
    balanceCents: 10600,
    lines: [
      line({}),
      line({ tripRequestId: "trip-bbbbbb", role: "LINKED", commissionCents: 2600, owedCents: 2600 }),
      line({ tripRequestId: "trip-cccccc", kind: "DEDUCTION", commissionCents: 8000, paidCents: 10500, owedCents: -2500, required: true }),
    ],
    payouts: [
      {
        id: "p1", sequence: 1, payoutDate: "2026-11-20T00:00:00.000Z", method: "STRIPE", reference: "po_OLD", totalCents: 5000,
        recordedByName: "Ana", createdAt: "2026-11-20T10:00:00.000Z", items: [{ tripRequestId: "x", role: "LANDING", amountCents: 5000 }],
      },
    ],
    ...over,
  }) as AdminTripperPayouts;
const ok = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
async function render(first: unknown = ok(detail()), locale: "en" | "es" = "en") {
  fetchMock.mockResolvedValueOnce(first);
  const c = (locale === "en" ? en : es).adminPages.commissionPayouts;
  await act(async () => root.render(<CommissionPayoutDetailClient copy={c} locale={locale} tripperId="juana" />));
  await flush();
}
const byLabel = (re: RegExp) => {
  const label = [...host.querySelectorAll("label")].find((l) => re.test(l.textContent ?? ""));
  return host.querySelector<HTMLInputElement | HTMLSelectElement>(`#${CSS.escape(label?.getAttribute("for") ?? "x")}`)!;
};
const buttons = () => [...document.body.querySelectorAll("button")];
const button = (re: RegExp) => buttons().find((b) => re.test(b.textContent ?? ""))!;
async function type(el: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); await Promise.resolve(); });
const checkboxes = () => [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];

it("selects every payable commission by default and totals them with the deductions", async () => {
  await render();
  expect(checkboxes().map((c) => c.checked)).toEqual([true, true, true]);
  expect(host.textContent).toContain("$106.00");
  expect(host.textContent).toContain("$131.00");
  expect(host.textContent).toContain("$25.00");
});

it("keeps deductions in, locked and marked as required", async () => {
  await render();
  const [, , deduction] = checkboxes();
  expect(deduction.disabled).toBe(true);
  expect(host.textContent).toContain(copy.detail.required);
  expect(host.textContent).toContain(copy.detail.deductionsHint);
});

it("leaving a commission out lowers the total", async () => {
  await render();
  await click(checkboxes()[1]);
  expect(checkboxes()[1].checked).toBe(false);
  expect(host.textContent).toContain("$80.00");
});

it("counts the selection in singular and plural", async () => {
  await render(ok(detail({ lines: [line({})] })), "es");
  expect(host.textContent).toContain("1 comisión seleccionada");
  expect(host.textContent).toContain("1 comisión");
  expect(host.textContent).not.toContain("1 comisiones");
  act(() => root.unmount());
  root = createRoot(host);
  await render(ok(detail()), "es");
  expect(host.textContent).toContain("2 comisiones seleccionadas");
});

it("will not record without a reference", async () => {
  await render();
  expect(button(/^Record payout$/).disabled).toBe(true);
});

it("asks for confirmation showing the Tripper, the total, the method and the reference", async () => {
  await render();
  await type(byLabel(/^Reference/) as HTMLInputElement, "wire-77");
  await click(button(/^Record payout$/));
  const dialog = document.body.querySelector('[role="dialog"]')?.textContent ?? "";
  expect(dialog).toContain("Juana Pérez");
  expect(dialog).toContain("$106.00");
  expect(dialog).toContain("Mercury");
  expect(dialog).toContain("wire-77");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("records one payout with the total the admin saw, and shows the new state", async () => {
  await render();
  await type(byLabel(/^Reference/) as HTMLInputElement, "wire-77");
  await click(button(/^Record payout$/));
  fetchMock.mockResolvedValueOnce(ok({ payout: { id: "p2" } }, 201)).mockResolvedValueOnce(ok(detail({ lines: [], payableCents: 0, deductionsCents: 0, balanceCents: 0 })));
  await click([...document.body.querySelectorAll('[role="dialog"] button')].find((b) => /Record payout/.test(b.textContent ?? ""))!);
  await flush();
  const post = fetchMock.mock.calls.find((c) => c[1]?.method === "POST")!;
  expect(JSON.parse(post[1].body)).toMatchObject({
    expectedTotalCents: 10600,
    method: "MERCURY",
    reference: "wire-77",
    items: [{ tripRequestId: "trip-aaaaaa", role: "LANDING" }, { tripRequestId: "trip-bbbbbb", role: "LINKED" }],
  });
  expect(host.textContent).toContain(copy.success);
  expect(host.textContent).toContain(copy.detail.nothingToPay);
});

it("a double click on the confirmation sends one request", async () => {
  await render();
  await type(byLabel(/^Reference/) as HTMLInputElement, "wire-77");
  await click(button(/^Record payout$/));
  let resolve!: (v: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
  const confirm = [...document.body.querySelectorAll('[role="dialog"] button')].find((b) => /Record payout/.test(b.textContent ?? ""))!;
  await act(async () => {
    confirm.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    confirm.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(fetchMock.mock.calls.filter((c) => c[1]?.method === "POST")).toHaveLength(1);
  expect([...document.body.querySelectorAll('[role="dialog"] button')].some((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  fetchMock.mockResolvedValueOnce(ok(detail()));
  await act(async () => resolve(ok({ payout: {} }, 201)));
  await flush();
});

it("when the figures changed, says so, records nothing and refreshes the list", async () => {
  await render();
  await type(byLabel(/^Reference/) as HTMLInputElement, "wire-77");
  await click(button(/^Record payout$/));
  fetchMock.mockResolvedValueOnce(ok({ error: "changed" }, 409)).mockResolvedValueOnce(ok(detail({ lines: [line({})], payableCents: 10500, deductionsCents: 0, balanceCents: 10500 })));
  await click([...document.body.querySelectorAll('[role="dialog"] button')].find((b) => /Record payout/.test(b.textContent ?? ""))!);
  await flush();
  expect(host.textContent).toContain(copy.errors.changed);
  expect(host.textContent).toContain("$105.00");
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("when deductions leave nothing to pay, explains the carry-over and blocks the payout", async () => {
  await render(
    ok(detail({ payableCents: 0, deductionsCents: 2500, balanceCents: -2500, lines: [line({ kind: "DEDUCTION", owedCents: -2500, required: true })] })),
  );
  expect(host.textContent).toContain(copy.detail.carryOver);
  await type(byLabel(/^Reference/) as HTMLInputElement, "x");
  expect(button(/^Record payout$/).disabled).toBe(true);
});

it("lists the past payouts with their reference", async () => {
  await render();
  expect(host.textContent).toContain("po_OLD");
  expect(host.textContent).toContain("Ana");
});

it("works in Spanish and has the same copy keys as English", async () => {
  await render(ok(detail()), "es");
  expect(host.textContent).toContain(es.adminPages.commissionPayouts.detail.linesTitle);
  const keys = (o: unknown, p = ""): string[] =>
    typeof o === "object" && o !== null ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p];
  expect(keys(es.adminPages.commissionPayouts).sort()).toEqual(keys(en.adminPages.commissionPayouts).sort());
});
