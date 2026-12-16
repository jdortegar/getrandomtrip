import { describe, expect, it } from "vitest";
import { toAdminCommissionFreeze } from "../commission-freeze";

const base = {
  frozenAt: new Date("2026-12-15T10:00:00.000Z"),
  landingTripperId: "pedro", landingTripperName: "Pedro", landingTripperSlug: "pedro", landingRate: 0.15,
  linkedTripperId: "juana", linkedTripperName: "Juana", linkedTripperSlug: "juana", linkedRate: 0.02,
  referrerTripperId: "rosa", referrerTripperName: "Rosa", referrerTripperSlug: "rosa", referrerRate: 0.05,
  stripeFeeUsd: 12.34, stripeFeeStatus: "SETTLED",
  manualSetAt: null, manualSetByName: null, refundsConfirmedAt: null,
};

describe("toAdminCommissionFreeze", () => {
  it("maps the frozen Trippers, rates and fee", () => {
    expect(toAdminCommissionFreeze(base)).toEqual({
      frozenAt: "2026-12-15T10:00:00.000Z",
      landing: { id: "pedro", name: "Pedro", slug: "pedro", rate: 0.15 },
      linked: { id: "juana", name: "Juana", slug: "juana", rate: 0.02 },
      referrer: { id: "rosa", name: "Rosa", slug: "rosa", rate: 0.05 },
      stripeFee: { status: "SETTLED", amountUsd: 12.34 },
      manual: null,
      refundsUnconfirmed: false,
    });
  });

  it("tells a record set by hand from one frozen at payment, with who and when", () => {
    const dto = toAdminCommissionFreeze({
      ...base,
      manualSetAt: new Date("2026-12-16T09:00:00.000Z"), manualSetByName: "Ana", refundsConfirmedAt: new Date(),
    });
    expect(dto.manual).toEqual({ at: "2026-12-16T09:00:00.000Z", byName: "Ana" });
    expect(dto.refundsUnconfirmed).toBe(false);
  });

  it("flags a hand-set record whose refund total was never confirmed, and never a frozen one", () => {
    expect(toAdminCommissionFreeze({ ...base, manualSetAt: new Date(), manualSetByName: null }).refundsUnconfirmed).toBe(true);
    expect(toAdminCommissionFreeze(base).refundsUnconfirmed).toBe(false);
  });

  it("shows no Tripper for a role that was none, but still returns the record", () => {
    const dto = toAdminCommissionFreeze({
      ...base, landingTripperId: null, landingTripperName: null, landingTripperSlug: null, landingRate: null,
      linkedTripperId: null, linkedTripperName: null, linkedTripperSlug: null, linkedRate: null,
    });
    expect(dto.landing).toBeNull();
    expect(dto.linked).toBeNull();
  });

  it("keeps the name and rate readable after the Tripper's account is deleted", () => {
    const dto = toAdminCommissionFreeze({ ...base, landingTripperId: null });
    expect(dto.landing).toEqual({ id: null, name: "Pedro", slug: "pedro", rate: 0.15 });
  });

  it("keeps an explicit 0% rate", () => {
    expect(toAdminCommissionFreeze({ ...base, landingRate: 0 }).landing?.rate).toBe(0);
  });

  it("reports a pending fee without an amount", () => {
    expect(toAdminCommissionFreeze({ ...base, stripeFeeUsd: null, stripeFeeStatus: "PENDING" }).stripeFee)
      .toEqual({ status: "PENDING", amountUsd: null });
  });

  it("reports a fee Stripe settled in another currency as unsupported, with no amount", () => {
    expect(toAdminCommissionFreeze({ ...base, stripeFeeUsd: null, stripeFeeStatus: "UNSUPPORTED_CURRENCY" }).stripeFee)
      .toEqual({ status: "UNSUPPORTED_CURRENCY", amountUsd: null });
  });

  it("a free booking shows a fee of 0", () => {
    expect(toAdminCommissionFreeze({ ...base, stripeFeeUsd: 0 }).stripeFee).toEqual({ status: "SETTLED", amountUsd: 0 });
  });

  it("shows the referrer, keeps an explicit 0% and survives the account being deleted", () => {
    expect(toAdminCommissionFreeze({ ...base, referrerRate: 0 }).referrer?.rate).toBe(0);
    expect(toAdminCommissionFreeze({ ...base, referrerTripperId: null }).referrer).toEqual({
      id: null, name: "Rosa", slug: "rosa", rate: 0.05,
    });
  });

  it("shows no referrer when the booking had none, or was frozen before referrers existed", () => {
    const none = { ...base, referrerTripperId: null, referrerTripperName: null, referrerTripperSlug: null, referrerRate: null };
    expect(toAdminCommissionFreeze(none).referrer).toBeNull();
    const legacy = { ...base } as Record<string, unknown>;
    for (const key of ["referrerTripperId", "referrerTripperName", "referrerTripperSlug", "referrerRate"]) delete legacy[key];
    expect(toAdminCommissionFreeze(legacy as unknown as typeof base).referrer).toBeNull();
  });
});
