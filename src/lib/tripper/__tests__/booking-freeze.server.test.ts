import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { DEFAULT_REFERRAL_COMMISSION, LINKED_TRIPPER_RATE } from "../commission";
import { freezeBookingCommission } from "../booking-freeze.server";

type Tripper = {
  id: string;
  name: string;
  tripperSlug: string | null;
  commission: number | null;
  referralCommission?: number | null;
  referredByTripperId?: string | null;
};

/** In-memory transaction: unique tripRequestId + skipDuplicates like Postgres. */
function fakeTx(opts: { tripperId: string | null; linkedId: string | null; users: Tripper[] }) {
  const rows: Record<string, unknown>[] = [];
  const tx = {
    tripRequest: {
      findUnique: vi.fn(async () => ({
        tripperId: opts.tripperId,
        user: { referredByTripperId: opts.linkedId },
      })),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => opts.users.find((u) => u.id === where.id) ?? null),
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
        opts.users.filter((u) => where.id.in.includes(u.id))),
    },
    bookingCommissionSnapshot: {
      createMany: vi.fn(async ({ data, skipDuplicates }: { data: Record<string, unknown>[]; skipDuplicates: boolean }) => {
        let count = 0;
        for (const row of data) {
          if (rows.some((r) => r.tripRequestId === row.tripRequestId)) {
            if (!skipDuplicates) throw new Error("unique violation");
            continue;
          }
          rows.push(row);
          count++;
        }
        return { count };
      }),
    },
  };
  return { tx: tx as unknown as Prisma.TransactionClient, rows };
}

const juana: Tripper = { id: "juana", name: "Juana", tripperSlug: "juana", commission: null };
const pedro: Tripper = { id: "pedro", name: "Pedro", tripperSlug: "pedro", commission: 0.12 };

describe("freezeBookingCommission", () => {
  it("freezes the Landing and Linked Trippers with their rates", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: "juana", users: [juana, pedro] });
    expect(await freezeBookingCommission(tx, "trip")).toBe(true);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tripRequestId: "trip",
      landingTripperId: "pedro", landingTripperName: "Pedro", landingTripperSlug: "pedro", landingRate: 0.12,
      linkedTripperId: "juana", linkedTripperName: "Juana", linkedTripperSlug: "juana", linkedRate: LINKED_TRIPPER_RATE,
    });
  });

  it("uses 15% when the Landing Tripper never had a rate set, and keeps an explicit 0", async () => {
    const unset = fakeTx({ tripperId: "juana", linkedId: null, users: [juana] });
    await freezeBookingCommission(unset.tx, "trip");
    expect(unset.rows[0]).toMatchObject({ landingRate: 0.15 });

    const zero = fakeTx({ tripperId: "pedro", linkedId: null, users: [{ ...pedro, commission: 0 }] });
    await freezeBookingCommission(zero.tx, "trip");
    expect(zero.rows[0]).toMatchObject({ landingRate: 0 });
  });

  it("the Linked rate is the single 2% constant", () => {
    expect(LINKED_TRIPPER_RATE).toBe(0.02);
  });

  it("still records the freeze when both Trippers are none", async () => {
    const { tx, rows } = fakeTx({ tripperId: null, linkedId: null, users: [] });
    expect(await freezeBookingCommission(tx, "trip")).toBe(true);
    expect(rows[0]).toMatchObject({
      tripRequestId: "trip",
      landingTripperId: null, landingRate: null, linkedTripperId: null, linkedRate: null,
    });
  });

  it("is write-once: a second freeze changes nothing and reports false", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedro] });
    await freezeBookingCommission(tx, "trip");
    const first = { ...rows[0] };
    pedro.commission = 0.5; // the Tripper's rate changes later
    expect(await freezeBookingCommission(tx, "trip")).toBe(false);
    pedro.commission = 0.12;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(first);
  });

  it("a free booking freezes a fee of 0, already settled", async () => {
    const { tx, rows } = fakeTx({ tripperId: null, linkedId: null, users: [] });
    await freezeBookingCommission(tx, "trip", { free: true });
    expect(rows[0]).toMatchObject({ stripeFeeUsd: 0, stripeFeeStatus: "SETTLED" });
  });

  it("a paid booking leaves the fee pending", async () => {
    const { tx, rows } = fakeTx({ tripperId: null, linkedId: null, users: [] });
    await freezeBookingCommission(tx, "trip");
    expect(rows[0].stripeFeeUsd ?? null).toBeNull();
    expect(rows[0].stripeFeeStatus ?? "PENDING").toBe("PENDING");
  });

  it("freezes no Tripper whose account no longer exists", async () => {
    const { tx, rows } = fakeTx({ tripperId: "gone", linkedId: null, users: [] });
    await freezeBookingCommission(tx, "trip");
    expect(rows[0]).toMatchObject({ landingTripperId: null, landingRate: null });
  });
});

describe("freezeBookingCommission: the Landing Tripper's referrer", () => {
  const rosa: Tripper = { id: "rosa", name: "Rosa", tripperSlug: "rosa", commission: null, referralCommission: null };
  const pedroReferred: Tripper = { ...pedro, commission: 0.12, referredByTripperId: "rosa" };

  it("freezes the referrer's id, name, slug and the default 5% when no rate was set", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred, rosa] });
    await freezeBookingCommission(tx, "trip");
    expect(DEFAULT_REFERRAL_COMMISSION).toBe(0.05);
    expect(rows[0]).toMatchObject({
      referrerTripperId: "rosa", referrerTripperName: "Rosa", referrerTripperSlug: "rosa", referrerRate: 0.05,
    });
  });

  it("uses the rate stored on the referrer, and keeps an explicit 0", async () => {
    const own = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred, { ...rosa, referralCommission: 0.1 }] });
    await freezeBookingCommission(own.tx, "trip");
    expect(own.rows[0]).toMatchObject({ referrerRate: 0.1 });

    const zero = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred, { ...rosa, referralCommission: 0 }] });
    await freezeBookingCommission(zero.tx, "trip");
    expect(zero.rows[0]).toMatchObject({ referrerRate: 0 });
  });

  it("does not read the Landing Tripper's own commission as the referrer's rate", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred, { ...rosa, commission: 0.9 }] });
    await freezeBookingCommission(tx, "trip");
    expect(rows[0]).toMatchObject({ landingRate: 0.12, referrerRate: 0.05 });
  });

  it("freezes no referrer when the Landing Tripper has none or the booking has no Landing Tripper", async () => {
    const none = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedro] });
    await freezeBookingCommission(none.tx, "trip");
    expect(none.rows[0]).toMatchObject({ referrerTripperId: null, referrerTripperName: null, referrerTripperSlug: null, referrerRate: null });

    const noLanding = fakeTx({ tripperId: null, linkedId: "juana", users: [{ ...juana, referredByTripperId: "rosa" }, rosa] });
    await freezeBookingCommission(noLanding.tx, "trip");
    expect(noLanding.rows[0]).toMatchObject({ referrerTripperId: null, referrerRate: null });
  });

  it("freezes the same person as Linked and as referrer on one booking", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: "rosa", users: [pedroReferred, rosa] });
    await freezeBookingCommission(tx, "trip");
    expect(rows[0]).toMatchObject({ linkedTripperId: "rosa", linkedRate: 0.02, referrerTripperId: "rosa", referrerRate: 0.05 });
  });

  it("is write-once for the referrer too", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred, rosa] });
    await freezeBookingCommission(tx, "trip");
    rosa.referralCommission = 0.5;
    expect(await freezeBookingCommission(tx, "trip")).toBe(false);
    rosa.referralCommission = null;
    expect(rows[0]).toMatchObject({ referrerRate: 0.05 });
  });

  it("freezes no referrer whose account no longer exists", async () => {
    const { tx, rows } = fakeTx({ tripperId: "pedro", linkedId: null, users: [pedroReferred] });
    await freezeBookingCommission(tx, "trip");
    expect(rows[0]).toMatchObject({ referrerTripperId: null, referrerRate: null });
  });
});
