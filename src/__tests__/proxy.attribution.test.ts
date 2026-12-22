import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import {
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  signAttribution,
  verifyAttribution,
} from "@/lib/tripper/attribution";

// The ID lookup has its own tests; here it finds nothing, so slugs are stored.
vi.mock("@/lib/tripper/proxyTripperId", () => ({
  lookupTripperId: async () => null,
}));
// Maintenance is covered by its own tests; keep these from calling /api/site-status.
vi.mock("@/lib/maintenance/proxyGate", () => ({
  maintenanceResponse: async () => null,
}));

describe("extractParamSlug — ?tripper= query-param collision guard (PR2 review finding #1)", () => {
  it("accepts a valid tripper slug from ?tripper=", async () => {
    const { extractParamSlug } = await import("../proxy");
    const req = new NextRequest("http://localhost/blog?tripper=carla-diaz");
    expect(extractParamSlug(req)).toBe("carla-diaz");
  });

  it("ignores the pre-existing blog-link display name in ?tripper= (has a space and capital letters)", async () => {
    const { extractParamSlug } = await import("../proxy");
    const req = new NextRequest(
      `http://localhost/blog?tripperId=abc123&tripper=${encodeURIComponent("Carla Diaz")}`,
    );
    expect(extractParamSlug(req)).toBeNull();
  });

  it("still trusts the /trippers/[slug] path segment unconditionally", async () => {
    const { extractParamSlug } = await import("../proxy");
    const req = new NextRequest("http://localhost/trippers/carla-diaz");
    expect(extractParamSlug(req)).toBe("carla-diaz");
  });
});

describe("applyAttribution", () => {
  const secret = "test-secret-for-proxy-attribution";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ATTRIBUTION_ENABLED", "true");
    vi.stubEnv("NEXTAUTH_SECRET", secret);
  });

  it("is a complete no-op when ATTRIBUTION_ENABLED is not 'true'", async () => {
    vi.stubEnv("ATTRIBUTION_ENABLED", "false");
    const { applyAttribution } = await import("../proxy");
    const req = new NextRequest("http://localhost/");
    const res = NextResponse.next();

    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)).toBeUndefined();
  });

  it("the newest link replaces the previous landing", async () => {
    const { applyAttribution } = await import("../proxy");

    const previous = await signAttribution("maria", secret, 60);
    const req = new NextRequest("http://localhost/?tripper=carla");
    req.cookies.set(GRT_TRIPPER_COOKIE, previous);
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.carla\./);
  });

  it("an existing landing cookie with no link is kept and refreshed", async () => {
    const { applyAttribution } = await import("../proxy");

    const signedCookie = await signAttribution("maria", secret, 60);
    const req = new NextRequest("http://localhost/");
    req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.maria\./);
  });

  it("exposes the new landing to the same request (Next merges x-middleware-set-cookie into cookies())", async () => {
    const { applyAttribution } = await import("../proxy");

    const res = NextResponse.next();
    await applyAttribution(new NextRequest("http://localhost/?tripper=carla"), res);

    expect(res.headers.get("x-middleware-set-cookie")).toMatch(
      /grt_tripper=v1\.carla\./,
    );
  });

  it("ignores a display-name ?tripper= query param (no cookie set) but accepts a real ?tripper= slug", async () => {
    const { applyAttribution } = await import("../proxy");

    const reqDisplayName = new NextRequest(
      `http://localhost/blog?tripper=${encodeURIComponent("Carla Diaz")}`,
    );
    const resDisplayName = NextResponse.next();
    await applyAttribution(reqDisplayName, resDisplayName);
    expect(resDisplayName.cookies.get(GRT_TRIPPER_COOKIE)?.value ?? "").toBe(
      "",
    );

    const reqSlug = new NextRequest(
      "http://localhost/blog?tripper=carla-diaz",
    );
    const resSlug = NextResponse.next();
    await applyAttribution(reqSlug, resSlug);
    expect(resSlug.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(
      /^v1\.carla-diaz\./,
    );
  });

  describe("grt_tripper_first (first link wins, 90 days)", () => {
    it("the first link opened writes the first-Tripper cookie, signed, for 90 days", async () => {
      const { applyAttribution } = await import("../proxy");

      const res = NextResponse.next();
      await applyAttribution(new NextRequest("http://localhost/?tripper=juana"), res);

      const cookie = res.cookies.get(GRT_TRIPPER_FIRST_COOKIE);
      expect(await verifyAttribution(cookie?.value, secret)).toBe("juana");
      expect(cookie?.maxAge).toBe(90 * 24 * 60 * 60);
    });

    it("a later link never overwrites a valid first-Tripper cookie, but still sets landing and last seen", async () => {
      const { applyAttribution } = await import("../proxy");

      const first = await signAttribution("juana", secret, 60);
      const req = new NextRequest("http://localhost/?tripper=pedro");
      req.cookies.set(GRT_TRIPPER_FIRST_COOKIE, first);
      const res = NextResponse.next();
      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_FIRST_COOKIE)).toBeUndefined();
      expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.pedro\./);
      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)?.value).toMatch(
        /^v1\.pedro\./,
      );
    });

    it("an expired or tampered first-Tripper cookie does not block the next link", async () => {
      const { applyAttribution } = await import("../proxy");

      const req = new NextRequest("http://localhost/?tripper=pedro");
      req.cookies.set(GRT_TRIPPER_FIRST_COOKIE, "v1.juana.1.forged");
      const res = NextResponse.next();
      await applyAttribution(req, res);

      expect(
        await verifyAttribution(
          res.cookies.get(GRT_TRIPPER_FIRST_COOKIE)?.value,
          secret,
        ),
      ).toBe("pedro");
    });

    it("browsing without a link neither writes nor extends the first-Tripper cookie", async () => {
      const { applyAttribution } = await import("../proxy");

      const first = await signAttribution("juana", secret, 60);
      const req = new NextRequest("http://localhost/");
      req.cookies.set(GRT_TRIPPER_FIRST_COOKIE, first);
      const res = NextResponse.next();
      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_FIRST_COOKIE)).toBeUndefined();
    });
  });

  describe("grt_tripper_last_seen (review finding #4)", () => {
    it("a NEW referral ('set') also (re-)signs the longer-lived last-seen cookie", async () => {
      const { applyAttribution } = await import("../proxy");

      const req = new NextRequest("http://localhost/blog?tripper=carla-diaz");
      const res = NextResponse.next();
      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)?.value).toMatch(
        /^v1\.carla-diaz\./,
      );
    });

    it("a 'keep' (exp refresh only, no new referral) does NOT touch the last-seen cookie", async () => {
      const { applyAttribution } = await import("../proxy");

      const signedCookie = await signAttribution("maria", secret, 60);
      const req = new NextRequest("http://localhost/");
      req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
      const res = NextResponse.next();

      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)).toBeUndefined();
    });

    it("having no landing at all does NOT delete the last-seen cookie", async () => {
      const { applyAttribution } = await import("../proxy");

      const res = NextResponse.next();
      await applyAttribution(new NextRequest("http://localhost/"), res);

      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)).toBeUndefined();
    });
  });
});


afterEach(() => vi.unstubAllEnvs());
it.each([
  ["http://localhost:3010", ""],
  ["https://develop--site.netlify.app", "site"],
] as const)(
  "signs the landing with the isolated nonproduction secret for %s",
  async (origin, site) => {
    vi.stubEnv("RT_DEPLOY_ENV", "nonproduction");
    vi.stubEnv("ATTRIBUTION_ENABLED", "true");
    vi.stubEnv("RT_NONPRODUCTION_AUTH_SECRET", "isolated-secret");
    vi.stubEnv("NEXTAUTH_SECRET", "inherited-production-secret");
    vi.stubEnv("NEXTAUTH_URL", "https://getrandomtrip.com");
    vi.stubEnv("NEXT_PUBLIC_RT_PUBLIC_ORIGIN", origin);
    vi.stubEnv("NEXT_PUBLIC_RT_SITE_NAME", site);
    const { applyAttribution } = await import("../proxy");
    const res = NextResponse.next();
    await applyAttribution(new NextRequest(`${origin}/?tripper=carla`), res);
    expect(
      await verifyAttribution(
        res.cookies.get(GRT_TRIPPER_COOKIE)?.value,
        "isolated-secret",
      ),
    ).toBe("carla");
  },
);
it("keeps browsing working without an isolated attribution secret", async () => {
  vi.stubEnv("RT_DEPLOY_ENV", "nonproduction");
  vi.stubEnv("ATTRIBUTION_ENABLED", "true");
  vi.stubEnv("RT_NONPRODUCTION_AUTH_SECRET", "");
  const { applyAttribution } = await import("../proxy");
  const res = NextResponse.next();
  await applyAttribution(
    new NextRequest("https://develop--site.netlify.app/?tripper=carla"),
    res,
  );
  expect(res.cookies.get(GRT_TRIPPER_COOKIE)).toBeUndefined();
});
