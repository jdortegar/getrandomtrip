import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  parseArgs,
  REVIEWED_WITHOUT_PERSONAL_DATA,
  STEPS,
} from "../anonymize-nonprod-database";

describe("anonymize-nonprod-database", () => {
  it("covers every table in the Prisma schema", () => {
    const schema = readFileSync(
      path.resolve(__dirname, "../../prisma/schema.prisma"),
      "utf8",
    );
    const tables = [...schema.matchAll(/@@map\("([^"]+)"\)/g)].map((m) => m[1]);
    const covered = [
      ...STEPS.map((step) => step.table),
      ...REVIEWED_WITHOUT_PERSONAL_DATA,
    ];
    expect([...new Set(covered)].sort()).toEqual([...tables].sort());
  });

  it("is a dry run unless --apply is given", () => {
    expect(parseArgs(["--keep=a@b.c,d@e.f"])).toEqual({
      apply: false,
      keep: ["a@b.c", "d@e.f"],
    });
    expect(parseArgs(["--keep=a@b.c", "--apply"]).apply).toBe(true);
  });

  it("rejects a mistyped option instead of ignoring it", () => {
    expect(() => parseArgs(["--aply"])).toThrow("Unknown option");
  });
});
