import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  GRT_REFERRAL_CHOICE_COOKIE,
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  REFERRAL_CHOICE_NONE,
  getAttributionSecret,
  verifyAttribution,
} from "@/lib/tripper/attribution";

const TRUSTED_ORIGIN = "http://localhost:3010";

function makeRequest(
  method: "POST" | "DELETE",
  body?: unknown,
  headers: Record<string, string> = { Origin: TRUSTED_ORIGIN },
) {
  const request = new Request("http://localhost/api/attribution/signup-choice", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // Origin is a forbidden header name for the Request constructor; set it
  // after construction, as the mode route test does.
  for (const [key, value] of Object.entries(headers)) {
    request.headers.set(key, value);
  }
  return request;
}

function cookieValue(res: Response, name: string): string | undefined {
  const header = res.headers.get("set-cookie") ?? "";
  return header.match(new RegExp(`${name}=([^;]*)`))?.[1];
}

describe("/api/attribution/signup-choice", () => {
  beforeEach(() => {
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret-for-signup-choice");
    vi.stubEnv("NEXTAUTH_URL", TRUSTED_ORIGIN);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects a cross-origin POST with 403 and sets no cookie", async () => {
    const { POST } = await import("../route");
    const res = await POST(
      makeRequest("POST", { choice: "juana" }, { Origin: "https://evil.example" }),
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("rejects a POST with no Origin or Referer", async () => {
    const { POST } = await import("../route");
    const res = await POST(makeRequest("POST", { choice: "juana" }, {}));
    expect(res.status).toBe(403);
  });

  it("stores a picked slug in a signed, httpOnly choice cookie", async () => {
    const { POST } = await import("../route");
    const res = await POST(makeRequest("POST", { choice: "juana" }));

    expect(res.status).toBe(200);
    const value = cookieValue(res, GRT_REFERRAL_CHOICE_COOKIE);
    expect(await verifyAttribution(value, getAttributionSecret())).toBe("juana");
    expect((res.headers.get("set-cookie") ?? "").toLowerCase()).toContain("httponly");
  });

  it("stores an explicit none (choice: null) so it survives the OAuth round trip", async () => {
    const { POST } = await import("../route");
    const res = await POST(makeRequest("POST", { choice: null }));

    expect(res.status).toBe(200);
    expect(
      await verifyAttribution(
        cookieValue(res, GRT_REFERRAL_CHOICE_COOKIE),
        getAttributionSecret(),
      ),
    ).toBe(REFERRAL_CHOICE_NONE);
  });

  it("never touches the landing, last-seen or first-Tripper cookies", async () => {
    const { POST } = await import("../route");
    const res = await POST(makeRequest("POST", { choice: "juana" }));
    const header = res.headers.get("set-cookie") ?? "";

    expect(header).not.toContain(`${GRT_TRIPPER_COOKIE}=`);
    expect(header).not.toContain(GRT_TRIPPER_LAST_SEEN_COOKIE);
    expect(header).not.toContain(GRT_TRIPPER_FIRST_COOKIE);
  });

  it.each([
    [{}],
    [{ choice: "" }],
    [{ choice: 5 }],
    [{ choice: "Not A Slug" }],
    [{ choice: "_none" }],
  ])("rejects an invalid choice %j with 400 and sets no cookie", async (body) => {
    const { POST } = await import("../route");
    const res = await POST(makeRequest("POST", body));
    expect(res.status).toBe(400);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("DELETE clears the choice cookie (origin guarded)", async () => {
    const { DELETE } = await import("../route");
    const res = await DELETE(makeRequest("DELETE"));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie") ?? "").toContain(
      `${GRT_REFERRAL_CHOICE_COOKIE}=;`,
    );

    const denied = await DELETE(
      makeRequest("DELETE", undefined, { Origin: "https://evil.example" }),
    );
    expect(denied.status).toBe(403);
  });
});
