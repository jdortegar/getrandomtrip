import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { LINKED_TRIPPER_RATE } from "../commission";
import { freezeBookingCommission } from "../booking-freeze.server";

type Tripper = { id: string; name: string; tripperSlug: string | null; commission: number | null };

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
