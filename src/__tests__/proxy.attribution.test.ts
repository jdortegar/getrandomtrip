import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  signAttribution,
  verifyAttribution,
} from "@/lib/tripper/attribution";

// Maintenance is covered by its own tests; keep these from calling /api/site-status.
vi.mock("@/lib/maintenance/proxyGate", () => ({
  maintenanceResponse: async () => null,
}));
vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn(),
}));

const getTokenMock = getToken as ReturnType<typeof vi.fn>;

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

    expect(getTokenMock).not.toHaveBeenCalled();
    expect(res.cookies.get(GRT_TRIPPER_COOKIE)).toBeUndefined();
  });

  it("the landing cookie is the only source: a session referrer claim neither clears a valid cookie nor forces another slug", async () => {
    getTokenMock.mockResolvedValue({ referredByTripperSlug: "maria" });
    const { applyAttribution } = await import("../proxy");

    const signedCookie = await signAttribution("carla", secret, 60);
    const req = new NextRequest("http://localhost/");
    req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
    const res = NextResponse.next();

    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.carla\./);
  });

  it("a signed-in traveler linked to maria lands on carla after opening carla's link", async () => {
    getTokenMock.mockResolvedValue({ referredByTripperSlug: "maria" });
    const { applyAttribution } = await import("../proxy");

    const req = new NextRequest("http://localhost/?tripper=carla");
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.carla\./);
  });

  it("a signed-in traveler with no referrer keeps the landing cookie (claim null does not clear it)", async () => {
    getTokenMock.mockResolvedValue({ referredByTripperSlug: null });
    const { applyAttribution } = await import("../proxy");

    const signedCookie = await signAttribution("carla", secret, 60);
    const req = new NextRequest("http://localhost/");
    req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.carla\./);
  });

  it("a session referrer never creates a landing on its own (no link, no cookie)", async () => {
    getTokenMock.mockResolvedValue({ referredByTripperSlug: "maria" });
    const { applyAttribution } = await import("../proxy");

    const res = NextResponse.next();
    await applyAttribution(new NextRequest("http://localhost/"), res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value ?? "").toBe("");
  });

  it("the newest link replaces the previous landing", async () => {
    getTokenMock.mockResolvedValue(null);
    const { applyAttribution } = await import("../proxy");

    const previous = await signAttribution("maria", secret, 60);
    const req = new NextRequest("http://localhost/?tripper=carla");
    req.cookies.set(GRT_TRIPPER_COOKIE, previous);
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.carla\./);
  });

  it("an existing landing cookie with no link is kept and refreshed", async () => {
    getTokenMock.mockResolvedValue(null);
    const { applyAttribution } = await import("../proxy");

    const signedCookie = await signAttribution("maria", secret, 60);
    const req = new NextRequest("http://localhost/");
    req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
    const res = NextResponse.next();
    await applyAttribution(req, res);

    expect(res.cookies.get(GRT_TRIPPER_COOKIE)?.value).toMatch(/^v1\.maria\./);
  });

  it("exposes the new landing to the same request (Next merges x-middleware-set-cookie into cookies()), signed-in users included", async () => {
    getTokenMock.mockResolvedValue({ referredByTripperSlug: "maria" });
    const { applyAttribution } = await import("../proxy");

    const res = NextResponse.next();
    await applyAttribution(new NextRequest("http://localhost/?tripper=carla"), res);

    expect(res.headers.get("x-middleware-set-cookie")).toMatch(
      /grt_tripper=v1\.carla\./,
    );
  });

  it("ignores a display-name ?tripper= query param (no cookie set) but accepts a real ?tripper= slug", async () => {
    getTokenMock.mockResolvedValue(null);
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

  describe("grt_tripper_last_seen (review finding #4)", () => {
    it("a NEW referral ('set') also (re-)signs the longer-lived last-seen cookie", async () => {
      getTokenMock.mockResolvedValue(null);
      const { applyAttribution } = await import("../proxy");

      const req = new NextRequest("http://localhost/blog?tripper=carla-diaz");
      const res = NextResponse.next();
      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)?.value).toMatch(
        /^v1\.carla-diaz\./,
      );
    });

    it("a 'keep' (exp refresh only, no new referral) does NOT touch the last-seen cookie", async () => {
      getTokenMock.mockResolvedValue(null);
      const { applyAttribution } = await import("../proxy");

      const signedCookie = await signAttribution("maria", secret, 60);
      const req = new NextRequest("http://localhost/");
      req.cookies.set(GRT_TRIPPER_COOKIE, signedCookie);
      const res = NextResponse.next();

      await applyAttribution(req, res);

      expect(res.cookies.get(GRT_TRIPPER_LAST_SEEN_COOKIE)).toBeUndefined();
    });

    it("having no landing at all does NOT delete the last-seen cookie", async () => {
      getTokenMock.mockResolvedValue(null);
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
