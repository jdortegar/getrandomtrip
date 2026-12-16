import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  list: vi.fn(),
  find: vi.fn(),
  recordPayment: vi.fn(),
  recordShare: vi.fn(),
}));
vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ refunds: { list: m.list } }) }));
vi.mock("@/lib/db/payment", () => ({ findRefundTarget: m.find, recordPaymentRefundTotal: m.recordPayment }));
vi.mock("@/lib/db/paymentShare", () => ({ recordShareRefundTotal: m.recordShare }));
import { syncRefundsForIntent } from "../refund-sync.server";

/** What `refunds.list` yields: an async iterable over every refund of the intent. */
const refunds = (...rows: { amount: number; currency?: string; status?: string }[]) => ({
  async *[Symbol.asyncIterator]() {
    for (const row of rows) yield { currency: "usd", status: "succeeded", ...row };
  },
});
const charge = (amount: number, currency = "usd") => refunds({ amount, currency });
const NOW = new Date("2026-12-16T10:00:00Z");

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.find.mockResolvedValue({ kind: "payment", paymentId: "p1" });
  m.recordPayment.mockResolvedValue(true);
  m.recordShare.mockResolvedValue(true);
});
afterEach(() => vi.useRealTimers());

describe("syncRefundsForIntent", () => {
  it("records the charge's current refunded total (partial) in major units", async () => {
    m.list.mockReturnValue(charge(1250));
    await expect(syncRefundsForIntent("pi_1")).resolves.toBe("recorded");
    expect(m.list).toHaveBeenCalledWith({ payment_intent: "pi_1", limit: 100 });
    expect(m.recordPayment).toHaveBeenCalledWith("p1", 12.5, NOW);
  });

  it("adds up every refund that stands and ignores failed and cancelled ones", async () => {
    m.list.mockReturnValue(
      refunds(
        { amount: 1000 },
        { amount: 250, status: "pending" },
        { amount: 700, status: "failed" },
        { amount: 900, status: "canceled" },
      ),
    );
    await syncRefundsForIntent("pi_1");
    expect(m.recordPayment).toHaveBeenCalledWith("p1", 12.5, NOW);
  });

  it("goes back to 0 when the only refund failed", async () => {
    m.list.mockReturnValue(refunds({ amount: 1000, status: "failed" }));
    await syncRefundsForIntent("pi_1");
    expect(m.recordPayment).toHaveBeenCalledWith("p1", 0, NOW);
  });

  it("records a share's charge against its share and booking", async () => {
    m.find.mockResolvedValue({ kind: "share", shareId: "s1", paymentId: "p1" });
    m.list.mockReturnValue(charge(500));
    await syncRefundsForIntent("pi_s");
    expect(m.recordShare).toHaveBeenCalledWith("s1", "p1", 5, NOW);
    expect(m.recordPayment).not.toHaveBeenCalled();
  });

  it("logs and skips an intent we do not hold, without calling Stripe", async () => {
    m.find.mockResolvedValue(null);
    await expect(syncRefundsForIntent("pi_x")).resolves.toBe("unknown");
    expect(m.list).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it("does not store a number for a charge that is not in USD", async () => {
    m.list.mockReturnValue(charge(1000, "ars"));
    await expect(syncRefundsForIntent("pi_1")).resolves.toBe("skipped");
    expect(m.recordPayment).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it("re-reads Stripe when a newer read beat it, so the last write holds the freshest total", async () => {
    m.list.mockReturnValueOnce(charge(100)).mockReturnValueOnce(charge(300));
    m.recordPayment.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(syncRefundsForIntent("pi_1")).resolves.toBe("recorded");
    expect(m.list).toHaveBeenCalledTimes(2);
    expect(m.recordPayment).toHaveBeenLastCalledWith("p1", 3, NOW);
  });

  it("throws (so Stripe retries) when it keeps losing to newer reads", async () => {
    m.list.mockReturnValue(charge(100));
    m.recordPayment.mockResolvedValue(false);
    await expect(syncRefundsForIntent("pi_1")).rejects.toThrow();
  });

  it("propagates a Stripe failure", async () => {
    m.list.mockImplementation(() => {
      throw new Error("network");
    });
    await expect(syncRefundsForIntent("pi_1")).rejects.toThrow("network");
  });
});
