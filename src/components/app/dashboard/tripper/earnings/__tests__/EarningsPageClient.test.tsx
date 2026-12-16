import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import esCopy from "@/dictionaries/es.json";
import enCopy from "@/dictionaries/en.json";
import type {
  TripperCommissionEntry,
  TripperCommissions,
} from "@/types/tripper";
import { EarningsPageClient } from "../EarningsPageClient";

const dict = esCopy.tripperEarnings;

const landing = (
  overrides: Record<string, unknown> = {},
): TripperCommissionEntry =>
  ({
    view: "LANDING",
    bookingId: "booking-landing-1",
    paidAt: "2026-03-10T12:00:00.000Z",
    state: "PAYABLE",
    rate: 0.15,
    reason: null,
    alsoLinked: false,
    amountChargedUsd: 1500,
    refundsUsd: 100,
    passedOnTaxesUsd: 100,
    costs: {
      transportationUsd: 200,
      hotelUsd: 300,
      activitiesUsd: 50,
      extrasUsd: 20,
    },
    stripeFeeUsd: 30,
    marginUsd: 700,
    commissionUsd: 105,
    payout: null,
    paidUsd: null,
    adjustmentUsd: null,
    tripCancelled: false,
    ...overrides,
  }) as TripperCommissionEntry;

const linked = (
  overrides: Record<string, unknown> = {},
): TripperCommissionEntry =>
  ({
    view: "LINKED",
    bookingId: "booking-linked-1",
    paidAt: "2026-03-09T12:00:00.000Z",
    state: "CALCULATED",
    rate: 0.02,
    reason: null,
    netSalesUsd: 1300,
    commissionUsd: 26,
    payout: null,
    paidUsd: null,
    adjustmentUsd: null,
    tripCancelled: false,
    ...overrides,
  }) as TripperCommissionEntry;

const referrer = (
  overrides: Record<string, unknown> = {},
): TripperCommissionEntry =>
  ({
    view: "REFERRER",
    bookingId: "booking-referrer-1",
    paidAt: "2026-03-08T12:00:00.000Z",
    state: "PAYABLE",
    rate: 0.05,
    reason: null,
    marginUsd: 700,
    commissionUsd: 35,
    payout: null,
    paidUsd: null,
    adjustmentUsd: null,
    tripCancelled: false,
    ...overrides,
  }) as TripperCommissionEntry;

const paidFields = {
  state: "PAID",
  payout: { date: "2026-12-15T00:00:00.000Z", method: "MERCURY", reference: "wire-4471" },
  paidUsd: 105,
  adjustmentUsd: null,
  tripCancelled: false,
};

const prior: TripperCommissionEntry = {
  view: "PRIOR_SYSTEM",
  bookingId: "booking-old-1",
  paidAt: "2025-01-01T00:00:00.000Z",
  state: "PRIOR_SYSTEM",
};

function render(
  entries: TripperCommissionEntry[],
  totals: Partial<TripperCommissions["totals"]> = { payableUsd: 105, calculatedUsd: 26 },
  d = dict,
) {
  const commissions: TripperCommissions = {
    entries,
    counts: {
      pendingCalculation: entries.filter(
        (e) => e.state === "PENDING_CALCULATION",
      ).length,
      priorSystem: entries.filter((e) => e.state === "PRIOR_SYSTEM").length,
    },
    totals: { payableUsd: 0, calculatedUsd: 0, paidUsd: 0, outstandingDeductionUsd: 0, ...totals },
  };
  return renderToStaticMarkup(
    <EarningsPageClient commissions={commissions} dict={d} locale="es" />,
  );
}

describe("EarningsPageClient", () => {
  it("does not promise a cancelled trip will become payable", () => {
    const html = render([landing({ state: "CALCULATED", tripCancelled: true })]);
    expect(html).toContain(dict.notes.calculatedCancelled);
    expect(html).not.toContain(dict.notes.calculated);
    expect(render([landing({ state: "CALCULATED", tripCancelled: false })])).toContain(
      dict.notes.calculated,
    );
  });

  it("shows payable and calculated totals as separate figures", () => {
    const html = render([landing(), linked()]);
    expect(html).toContain(dict.kpis.payable);
    expect(html).toContain(dict.kpis.calculated);
    expect(html).toMatch(/\$105/);
    expect(html).toMatch(/\$26/);
    expect(html).not.toMatch(/\$131/);
  });

  it("shows the Landing Tripper the costs, margin and commission", () => {
    const html = render([landing()]);
    for (const label of [
      dict.fields.amountCharged,
      dict.fields.refunds,
      dict.fields.passedOnTaxes,
      dict.fields.transportation,
      dict.fields.hotel,
      dict.fields.activities,
      dict.fields.extras,
      dict.fields.stripeFee,
      dict.fields.margin,
    ]) {
      expect(html).toContain(label);
    }
  });

  it("shows the Linked Tripper net sales and no margin or costs", () => {
    const html = render([linked()]);
    expect(html).toContain(dict.fields.netSales);
    for (const label of [
      dict.fields.margin,
      dict.fields.hotel,
      dict.fields.stripeFee,
      dict.fields.amountCharged,
    ]) {
      expect(html).not.toContain(label);
    }
  });

  it("shows no amount for a pending calculation and says why", () => {
    const html = render(
      [
        landing({
          state: "PENDING_CALCULATION",
          commissionUsd: null,
          amountChargedUsd: null,
          refundsUsd: null,
          passedOnTaxesUsd: null,
          costs: {
            transportationUsd: null,
            hotelUsd: null,
            activitiesUsd: null,
            extrasUsd: null,
          },
          stripeFeeUsd: null,
          marginUsd: null,
        }),
      ],
      { payableUsd: 0, calculatedUsd: 0 },
    );
    expect(html).toContain(dict.notes.pending);
    const list = html.slice(html.indexOf(dict.list.title));
    expect(list).not.toContain("$");
  });

  it("lists a prior-system booking with a note and no amount", () => {
    const html = render([prior], { payableUsd: 0, calculatedUsd: 0 });
    expect(html).toContain(dict.state.PRIOR_SYSTEM);
    expect(html).toContain(dict.notes.prior);
    expect(html.slice(html.indexOf(dict.list.title))).not.toContain("$");
  });

  it("explains a zero commission when the Tripper is the buyer", () => {
    const html = render([landing({ reason: "BUYER", commissionUsd: 0 })]);
    expect(html).toContain(dict.reasons.BUYER);
  });

  it("explains that the landing already earned the 15% for a Landing and Linked Tripper", () => {
    const html = render([landing({ alsoLinked: true })]);
    expect(html).toContain(dict.reasons.ALSO_LINKED);
  });

  it("shows an empty state", () => {
    const html = render([], { payableUsd: 0, calculatedUsd: 0 });
    expect(html).toContain(dict.emptyState.title);
  });

  it("never renders a traveler, an email or a destination", () => {
    const html = render([landing(), linked(), prior]);
    expect(html).not.toMatch(/@|mailto:|destino/i);
  });

  it("has English copy for every Spanish key", () => {
    const keys = (o: unknown, p = ""): string[] =>
      typeof o === "object" && o !== null
        ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`))
        : [p];
    expect(keys(enCopy.tripperEarnings).sort()).toEqual(
      keys(esCopy.tripperEarnings).sort(),
    );
  });

  it("shows the referrer only the margin, the rate and their commission", () => {
    const html = render([referrer()], { payableUsd: 35, calculatedUsd: 0 });
    expect(html).toContain(dict.role.REFERRER);
    expect(html).toContain(dict.fields.margin);
    expect(html).toContain(dict.notes.referrer);
    expect(html).toMatch(/\$35/);
    for (const label of [
      dict.fields.netSales,
      dict.fields.amountCharged,
      dict.fields.refunds,
      dict.fields.passedOnTaxes,
      dict.fields.transportation,
      dict.fields.hotel,
      dict.fields.activities,
      dict.fields.extras,
      dict.fields.stripeFee,
    ]) {
      expect(html).not.toContain(label);
    }
  });

  it("lists two cards for the same booking when one person is Linked and the referrer", () => {
    const html = render(
      [
        linked({ bookingId: "booking-both-1" }),
        referrer({ bookingId: "booking-both-1" }),
      ],
      { payableUsd: 35, calculatedUsd: 26 },
    );
    expect(html).toContain(dict.role.LINKED);
    expect(html).toContain(dict.role.REFERRER);
    expect(html.match(/data-component="CommissionCard"/g)).toHaveLength(2);
    expect(html.match(/data-component="StatusIndicatorBadge"/g)).toHaveLength(2);
    // Net sales appear once: only in the Linked entry.
    expect(html.match(new RegExp(dict.fields.netSales, "g"))).toHaveLength(1);
  });

  it("explains a zero commission when the referrer is the buyer, in both languages", () => {
    const html = render([referrer({ reason: "BUYER", commissionUsd: 0 })], {
      payableUsd: 0,
      calculatedUsd: 0,
    });
    expect(html).toContain(dict.reasons.BUYER);
  });

  it("never writes a rate as a fixed number in the referrer copy", () => {
    for (const d of [esCopy.tripperEarnings, enCopy.tripperEarnings]) {
      expect(d.role.REFERRER).not.toMatch(/\d/);
      expect(d.notes.referrer).not.toMatch(/\d/);
    }
  });

  describe("payouts", () => {
    it("shows PAID with the payout date and the reference", () => {
      const html = render([landing(paidFields)], { payableUsd: 0, calculatedUsd: 0, paidUsd: 105 });
      expect(html).toContain(dict.state.PAID);
      expect(html).toContain(dict.list.paidOnDate);
      expect(html).toContain("15 dic 2026");
      expect(html).toContain("wire-4471");
      expect(html).toContain(dict.method.MERCURY);
    });

    it("keeps the paid total apart from the payable total, never adding them", () => {
      const html = render([landing(paidFields), referrer()], { payableUsd: 35, calculatedUsd: 0, paidUsd: 105 });
      expect(html).toContain(dict.kpis.paid);
      expect(html).toContain(dict.kpis.payable);
      expect(html).toMatch(/\$105\.00/);
      expect(html).toMatch(/\$35\.00/);
      expect(html).not.toMatch(/\$140/);
    });

    it("explains an outstanding deduction in plain words, with its amount", () => {
      const html = render(
        [landing({ ...paidFields, commissionUsd: 30, adjustmentUsd: -75 })],
        { payableUsd: 0, calculatedUsd: 0, paidUsd: 105, outstandingDeductionUsd: 75 },
      );
      expect(html).toContain(dict.kpis.deduction);
      expect(html).toContain(dict.notes.deduction.replace("{{amount}}", "$75.00"));
    });

    it("explains an adjustment in the Tripper's favor", () => {
      const html = render([landing({ ...paidFields, commissionUsd: 110, adjustmentUsd: 5 })], { payableUsd: 5, calculatedUsd: 0, paidUsd: 105 });
      expect(html).toContain(dict.notes.adjustment.replace("{{amount}}", "$5.00"));
    });

    it("shows no deduction card or reference when nothing was paid", () => {
      const html = render([landing()]);
      expect(html).not.toContain(dict.kpis.deduction);
      expect(html).not.toContain(dict.list.reference);
    });
  });
});
