import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  signAttribution,
  verifyAttribution,
} from "@/lib/tripper/attribution";
import {
  lookupTripperId,
  resetTripperIdCache,
} from "@/lib/tripper/proxyTripperId";
import { applyAttribution } from "../proxy";

const secret = "test-secret-for-tripper-id";
const ORIGIN = "http://localhost";
const lookup = vi.fn();

beforeEach(() => {
  vi.stubEnv("ATTRIBUTION_ENABLED", "true");
  vi.stubEnv("NEXTAUTH_SECRET", secret);
  lookup.mockReset().mockImplementation(async (slug: string) => `u-${slug}`);
});

async function run(path: string, cookies: Record<string, string> = {}) {
  const req = new NextRequest(`${ORIGIN}${path}`);
  for (const [name, pointer] of Object.entries(cookies)) {
    req.cookies.set(name, await signAttribution(pointer, secret, 60));
  }
  const res = NextResponse.next();
  await applyAttribution(req, res, lookup);
  return (name: string) => verifyAttribution(res.cookies.get(name)?.value, secret);
}

describe("attribution cookies hold the Tripper ID", () => {
  it.each(["/trippers/ana", "/en/trippers/ana", "/?tripper=ana"])(
    "stores the ID in the three cookies for %s with one lookup",
    async (path) => {
      const read = await run(path);
      for (const name of [GRT_TRIPPER_COOKIE, GRT_TRIPPER_FIRST_COOKIE, GRT_TRIPPER_LAST_SEEN_COOKIE]) {
        expect(await read(name)).toBe("id_u-ana");
      }
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(lookup).toHaveBeenCalledWith("ana", ORIGIN);
    },
  );

  it("falls back to the slug when the lookup finds nothing", async () => {
    lookup.mockResolvedValue(null);
    const read = await run("/?tripper=ana");
    expect(await read(GRT_TRIPPER_COOKIE)).toBe("ana");
    expect(await read(GRT_TRIPPER_FIRST_COOKIE)).toBe("ana");
  });

  it("keeps an ID cookie while browsing without a lookup", async () => {
    const read = await run("/blog", { [GRT_TRIPPER_COOKIE]: "id_u-ana" });
    expect(await read(GRT_TRIPPER_COOKIE)).toBe("id_u-ana");
    expect(lookup).not.toHaveBeenCalled();
  });

  it("upgrades an older slug cookie while browsing", async () => {
    const read = await run("/blog", { [GRT_TRIPPER_COOKIE]: "ana" });
    expect(await read(GRT_TRIPPER_COOKIE)).toBe("id_u-ana");
  });

  it("does no lookup for a visitor without attribution", async () => {
    await run("/blog");
    expect(lookup).not.toHaveBeenCalled();
  });

  it("does not replace the first Tripper", async () => {
    const read = await run("/?tripper=pedro", { [GRT_TRIPPER_FIRST_COOKIE]: "id_u-ana" });
    expect(await read(GRT_TRIPPER_FIRST_COOKIE)).toBeNull(); // not rewritten
    expect(await read(GRT_TRIPPER_COOKIE)).toBe("id_u-pedro");
  });
});

describe("lookupTripperId", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    resetTripperIdCache();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("asks the internal API once and reuses the answer", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: "u-ana" }) });
    expect(await lookupTripperId("ana", ORIGIN)).toBe("u-ana");
    expect(await lookupTripperId("ana", ORIGIN)).toBe("u-ana");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `${ORIGIN}/api/attribution/tripper-id?slug=ana`,
    );
  });

  it("returns null on errors and does not remember them", async () => {
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    expect(await lookupTripperId("ana", ORIGIN)).toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await lookupTripperId("ana", ORIGIN)).toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ id: "u-ana" }) });
    expect(await lookupTripperId("ana", ORIGIN)).toBe("u-ana");
  });
});
