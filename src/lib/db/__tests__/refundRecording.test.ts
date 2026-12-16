import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({
  payment: { findUnique: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  paymentShare: { findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
import { findRefundTarget, recordPaymentRefundTotal } from "../payment";
import { recordShareRefundTotal } from "../paymentShare";

const readAt = new Date("2026-12-16T10:00:00Z");
const staleGuard = [{ refundSyncedAt: null }, { refundSyncedAt: { lte: readAt } }];

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db));
});

describe("findRefundTarget", () => {
  it("finds a share by its intent first", async () => {
    db.paymentShare.findUnique.mockResolvedValue({ id: "s1", paymentId: "p1" });
    await expect(findRefundTarget("pi_1")).resolves.toEqual({ kind: "share", shareId: "s1", paymentId: "p1" });
  });
  it("falls back to the trip payment by intent, then by provider id", async () => {
    db.paymentShare.findUnique.mockResolvedValue(null);
    db.payment.findUnique.mockResolvedValue(null);
    db.payment.findFirst.mockResolvedValue({ id: "p9" });
    await expect(findRefundTarget("pi_2")).resolves.toEqual({ kind: "payment", paymentId: "p9" });
  });
  it("returns null for an unknown intent", async () => {
    db.paymentShare.findUnique.mockResolvedValue(null);
    db.payment.findUnique.mockResolvedValue(null);
    db.payment.findFirst.mockResolvedValue(null);
    await expect(findRefundTarget("pi_x")).resolves.toBeNull();
  });
});

describe("recordPaymentRefundTotal", () => {
  it("stores the total, never an increment, guarded against an older read", async () => {
    db.payment.findUnique.mockResolvedValue({ refundedAmount: 0 });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    await expect(recordPaymentRefundTotal("p1", 40.5, readAt)).resolves.toBe(true);
    expect(db.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "p1", OR: staleGuard },
      data: { refundedAmount: 40.5, refundedAt: readAt, refundSyncedAt: readAt },
    });
  });
  it("keeps refundedAt when the total did not change", async () => {
    db.payment.findUnique.mockResolvedValue({ refundedAmount: 40.5 });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    await recordPaymentRefundTotal("p1", 40.5, readAt);
    expect(db.payment.updateMany.mock.calls[0][0].data).toEqual({ refundedAmount: 40.5, refundSyncedAt: readAt });
  });
  it("lowers the total and clears refundedAt when a refund no longer counts", async () => {
    db.payment.findUnique.mockResolvedValue({ refundedAmount: 40.5 });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    await recordPaymentRefundTotal("p1", 0, readAt);
    expect(db.payment.updateMany.mock.calls[0][0].data).toEqual({
      refundedAmount: 0, refundedAt: null, refundSyncedAt: readAt,
    });
  });
  it("reports false when a newer read already won", async () => {
    db.payment.findUnique.mockResolvedValue({ refundedAmount: 10 });
    db.payment.updateMany.mockResolvedValue({ count: 0 });
    await expect(recordPaymentRefundTotal("p1", 5, readAt)).resolves.toBe(false);
  });
});

describe("recordShareRefundTotal", () => {
  it("stores the share total and the booking total as the sum of every share, under a payment row lock", async () => {
    db.paymentShare.findUnique.mockResolvedValue({ refundedAmount: 0 });
    db.paymentShare.updateMany.mockResolvedValue({ count: 1 });
    db.paymentShare.findMany.mockResolvedValue([{ refundedAmount: 10.1 }, { refundedAmount: 20.2 }]);
    db.payment.findUnique.mockResolvedValue({ refundedAmount: 0 });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    await expect(recordShareRefundTotal("s1", "p1", 20.2, readAt)).resolves.toBe(true);
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    expect(db.paymentShare.updateMany).toHaveBeenCalledWith({
      where: { id: "s1", OR: staleGuard },
      data: { refundedAmount: 20.2, refundSyncedAt: readAt },
    });
    expect(db.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { refundedAmount: 30.3, refundedAt: readAt },
    });
  });
  it("leaves the booking untouched when the share read was stale", async () => {
    db.paymentShare.findUnique.mockResolvedValue({ refundedAmount: 5 });
    db.paymentShare.updateMany.mockResolvedValue({ count: 0 });
    await expect(recordShareRefundTotal("s1", "p1", 1, readAt)).resolves.toBe(false);
    expect(db.payment.updateMany).not.toHaveBeenCalled();
  });
});
