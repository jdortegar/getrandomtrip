import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(process.cwd(), "src/components/app/tripper-profile");

describe("client files of the public profile", () => {
  // A server component that imports a plain value from a "use client" file gets
  // undefined in the real app. Tests render without that boundary and miss it.
  it("export only components, never plain values", () => {
    const offenders = readdirSync(DIR)
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => ({ file, source: readFileSync(join(DIR, file), "utf8") }))
      .filter(({ source }) => /^["']use client["']/.test(source))
      .filter(({ source }) => /^export (const|let|enum) /m.test(source))
      .map(({ file }) => file);

    expect(offenders).toEqual([]);
  });
});
