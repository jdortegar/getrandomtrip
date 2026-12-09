import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  updateMany: vi.fn(),
}));
const mail = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { xsedNotificationSignup: { findMany: db.findMany, updateMany: db.updateMany } },
}));
vi.mock("@/lib/helpers/sendMail", () => mail);
vi.mock("@/lib/deployment", () => ({ isProductionDeployment: () => true }));

import { POST } from "../route";

const subscribers = [
  { id: "ar", email: "ar@example.com", locale: "es", timezone: "America/Argentina/Buenos_Aires" },
  { id: "es", email: "es@example.com", locale: "es", timezone: "Europe/Madrid" },
  { id: "in", email: "in@example.com", locale: "en", timezone: "Asia/Kolkata" },
  { id: "la", email: "la@example.com", locale: "en", timezone: "America/Los_Angeles" },
  { id: "none", email: "none@example.com", locale: "es", timezone: null },
  { id: "m12", email: "m12@example.com", locale: "en", timezone: "Etc/GMT+12" },
];
const call = (query = "") =>
  POST(
    new Request(`https://x.test/api/internal/xsed/notify${query}`, {
      method: "POST",
      headers: { authorization: "Bearer secret" },
    }),
  );
const emailedAt = async (iso: string) => {
  vi.setSystemTime(new Date(iso));
  const body = await (await call()).json();
  return { body, to: mail.sendMail.mock.calls.map(([arg]) => arg.to).sort() };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("CRON_SECRET", "secret");
  db.findMany.mockReset().mockResolvedValue(subscribers);
  db.updateMany.mockReset().mockResolvedValue({ count: 0 });
  mail.sendMail.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("XSED drop email cron", () => {
  it.each([
    ["2026-12-13T16:50:00Z", ["es@example.com"]], // 17:50 Sunday in Madrid
    ["2026-12-13T12:20:00Z", ["in@example.com"]], // 17:50 Sunday in Kolkata
    ["2026-12-13T20:50:00Z", ["ar@example.com", "none@example.com"]], // Buenos Aires (and no zone → Buenos Aires)
    ["2026-12-14T01:50:00Z", ["la@example.com"]], // Sunday 17:50 in Los Angeles (Monday UTC)
    ["2026-12-14T05:50:00Z", ["m12@example.com"]], // Sunday 17:50 at UTC-12, where no country lives
  ])("at %s emails only subscribers at 17:50 local Sunday", async (iso, expected) => {
    const { body, to } = await emailedAt(iso);
    expect(to).toEqual(expected);
    expect(body).toMatchObject({ sent: expected.length, total: expected.length });
    const [{ where, data }] = db.updateMany.mock.calls[0]!;
    expect(where.id.in.sort()).toEqual(
      subscribers.filter((s) => expected.includes(s.email)).map((s) => s.id).sort(),
    );
    expect(data.lastNotifiedAt).toEqual(new Date(iso));
  });

  it("only considers subscribers not emailed in the last 72 hours", async () => {
    await emailedAt("2026-12-13T16:50:00Z");
    const { where } = db.findMany.mock.calls[0]![0];
    expect(where.OR).toEqual([
      { lastNotifiedAt: null },
      { lastNotifiedAt: { lt: new Date("2026-12-10T16:50:00Z") } },
    ]);
  });

  it("skips the database when no timezone is at 17:50 (14:00 UTC is 17:50 only at UTC+3:50)", async () => {
    const { body, to } = await emailedAt("2026-12-13T14:00:00Z");
    expect(to).toEqual([]);
    expect(body).toEqual({ skipped: "no timezone due" });
    expect(db.findMany).not.toHaveBeenCalled();
  });

  it("emails nobody when a zone is due but no subscriber lives there", async () => {
    // 17:50 in Tokyo; no subscriber is in UTC+9.
    const { body, to } = await emailedAt("2026-12-13T08:50:00Z");
    expect(to).toEqual([]);
    expect(body).toMatchObject({ sent: 0 });
    expect(db.findMany).toHaveBeenCalledOnce();
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it("skips the database on days other than Sunday and Monday UTC", async () => {
    const { body } = await emailedAt("2026-12-15T16:50:00Z");
    expect(body).toEqual({ skipped: "not drop day send hours" });
    expect(db.findMany).not.toHaveBeenCalled();
  });

  it("does not stamp subscribers whose email failed", async () => {
    mail.sendMail.mockRejectedValueOnce(new Error("smtp down"));
    vi.setSystemTime(new Date("2026-12-13T20:50:00Z"));
    const body = await (await call()).json();
    expect(body).toMatchObject({ sent: 1, total: 2 });
    expect(db.updateMany.mock.calls[0]![0].where.id.in).toEqual(["none"]);
  });

  it("rejects a missing or wrong secret", async () => {
    const res = await POST(
      new Request("https://x.test/api/internal/xsed/notify", { method: "POST" }),
    );
    expect(res.status).toBe(401);
    expect(mail.sendMail).not.toHaveBeenCalled();
  });
});
