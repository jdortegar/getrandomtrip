import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { AdminBookingCommission } from "@/lib/admin/types";
import { BookingCommissionResults } from "../BookingCommissionResults";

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

const commission: AdminBookingCommission = {
  state: "CALCULATED",
  costs: {
    passedOnTaxesUsd: 100, transportationUsd: 300, hotelUsd: 300, activitiesUsd: 100, extrasUsd: 30,
    internalNotes: null, final: true, finalizedAt: "2026-12-16T10:00:00.000Z", finalizedByName: "Ana",
  },
  amountChargedUsd: 1100, refundsUsd: 0, refundNotRecorded: false, netSalesUsd: 1000, marginUsd: 250,
  stripeFee: { status: "SETTLED", amountUsd: 20, manualUsd: null },
  commissionPaid: false,
  beneficiaries: [
    { role: "LANDING", tripperName: "Pedro", rate: 0.15, baseKind: "MARGIN", baseUsd: 250, amountUsd: 37.5, state: "CALCULATED", reason: null },
    { role: "LINKED", tripperName: "Juana", rate: 0.02, baseKind: "NET_SALES", baseUsd: 1000, amountUsd: 20, state: "CALCULATED", reason: null },
    { role: "REFERRER", tripperName: "Rosa", rate: 0.05, baseKind: "MARGIN", baseUsd: 250, amountUsd: 12.5, state: "CALCULATED", reason: null },
  ],
};

it("shows the referrer as a third beneficiary with their rate, margin base and commission", () => {
  act(() => root.render(<BookingCommissionResults commission={commission} copy={en.adminTripFulfillment.commission.results} locale="en" />));
  const items = [...host.querySelectorAll("li[data-role]")].map((li) => li.getAttribute("data-role"));
  expect(items).toEqual(["LANDING", "LINKED", "REFERRER"]);
  const referrer = host.querySelector('li[data-role="REFERRER"]')?.textContent ?? "";
  expect(referrer).toContain("Rosa");
  expect(referrer).toContain("$12.50");
  expect(referrer).toContain("5%");
  expect(referrer).toContain("of margin");
});
