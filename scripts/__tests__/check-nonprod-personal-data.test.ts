import { afterEach, describe, expect, it, vi } from "vitest";

import {
  checkPersonalData,
  DEVELOP_DATABASE_HOST,
  getDevelopConnectionString,
} from "../check-nonprod-personal-data";

function stubDatabase(host: string, deployEnv = "nonproduction") {
  vi.stubEnv("RT_DEPLOY_ENV", deployEnv);
  vi.stubEnv("RT_NONPRODUCTION_DATABASE_HOST", host);
  vi.stubEnv("DATABASE_URL", `postgresql://user:hidden@${host}/app`);
}

afterEach(() => vi.unstubAllEnvs());

describe("getDevelopConnectionString", () => {
  it("accepts the develop host", () => {
    stubDatabase(DEVELOP_DATABASE_HOST);
    expect(getDevelopConnectionString()).toContain(DEVELOP_DATABASE_HOST);
  });

  it("refuses any other host, even when the environment approves it", () => {
    stubDatabase("production.db.test");
    expect(() => getDevelopConnectionString()).toThrow("not the develop");
  });

  it("refuses a production deployment", () => {
    stubDatabase(DEVELOP_DATABASE_HOST, "production");
    expect(() => getDevelopConnectionString()).toThrow("production");
  });
});

describe("checkPersonalData verdict", () => {
  const empty = { total: 0, real_rows: 0, people: 0, n: 0 };

  it("reports no signs when every count is zero", async () => {
    const result = await checkPersonalData(async () => [empty]);
    expect(result.verdict).toBe("NO_SIGNS");
  });

  it("asks for a review when real-looking emails exist", async () => {
    const result = await checkPersonalData(async () => [
      { ...empty, people: 1 },
    ]);
    expect(result.verdict).toBe("REVIEW");
  });

  it("reports production data when a live payment exists", async () => {
    const result = await checkPersonalData(async (sql) => [
      { ...empty, n: sql.includes("livemode") ? 1 : 0 },
    ]);
    expect(result.verdict).toBe("PRODUCTION_DATA");
  });

  it("never calls a failed check clean, and hides the error message", async () => {
    const result = await checkPersonalData(async () => {
      throw Object.assign(new Error("secret@person.com"), { code: "42P01" });
    });
    expect(result.verdict).toBe("INCOMPLETE");
    expect(result.lines.join("\n")).toContain("42P01");
    expect(result.lines.join("\n")).not.toContain("secret@person.com");
  });
});
