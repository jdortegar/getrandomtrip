import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../../..");
const PUBLIC_MODELS =
  "blogPost|blogPostSlugHistory|blogPostTranslation|experience|review|siteSetting|tripperProfileVersion|user";
const WRITE = new RegExp(
  `\\.(${PUBLIC_MODELS})\\s*\\.(create|createMany|delete|deleteMany|update|updateMany|upsert)\\(`,
);

/** Files that write these models without refreshing, and why that is right. */
const NO_REFRESH_NEEDED: Record<string, string> = {
  "app/api/admin/users/route.ts": "the new account is hidden until its first publication",
  "app/api/auth/register/route.ts": "travelers are not public; an invited Tripper is once ensureTripperSlug refreshes",
  "app/api/auth/reset-password/route.ts": "password only",
  "app/api/auth/signup/route.ts": "new traveler, not on any public page",
  "app/api/auth/verify-email/route.ts": "email verification only",
  "app/api/travelers/[id]/route.ts": "travel documents only",
  "app/api/tripper-invite/accept/route.ts": "password only; granting the role refreshes",
  "app/api/trips/[id]/buyer-documents/route.ts": "travel documents only",
  "app/api/user/documents/route.ts": "travel documents only",
  "app/api/user/locale/route.ts": "email language only",
  "app/api/user/password/route.ts": "password only",
  "lib/blog/blogRepository.ts": "runs in the caller's transaction; the caller refreshes",
  "lib/db/db-utils.ts": "helpers no route uses",
  "lib/db/tripper-queries.ts": "likes only, they can lag",
  "lib/experiences/deletion.ts": "the routes that call it refresh",
  "lib/travelers/travelerInviteTokens.ts": "travel documents only",
  "lib/tripper-profile/reviews.server.ts": "versions in review are not public",
  "lib/tripper/attribution-server.ts": "referral only",
};

const writers = readdirSync(SRC, { encoding: "utf8", recursive: true })
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"))
  .map((file) => ({ file, source: readFileSync(path.join(SRC, file), "utf8") }))
  .filter(({ source }) => WRITE.test(source));

describe("writes to content that public pages show", () => {
  it("refresh the public cache, or say here why they do not need to", () => {
    const missing = writers
      .filter(({ source }) => !source.includes("refreshPublicContent()"))
      .map(({ file }) => file)
      .filter((file) => !(file in NO_REFRESH_NEEDED));
    expect(missing).toEqual([]);
  });

  it("has no outdated exceptions", () => {
    const withoutRefresh = writers
      .filter(({ source }) => !source.includes("refreshPublicContent()"))
      .map(({ file }) => file);
    expect(Object.keys(NO_REFRESH_NEEDED).filter((file) => !withoutRefresh.includes(file))).toEqual([]);
  });
});
