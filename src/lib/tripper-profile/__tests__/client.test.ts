import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROFILE_UPLOAD_PART_BYTES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import {
  TripperProfileConflictError,
  TripperProfileIssuesError,
  TripperProfileSlugError,
  changeTripperProfileUrl,
  saveTripperProfileDraft,
  submitTripperProfile,
  uploadTripperProfileFile,
} from "@/lib/tripper-profile/client";
import { completeContent } from "./fixture";

const fetchMock = vi.fn();
const answer = (status: number, body: unknown = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status });
const issues = [{ code: "too_long", path: "bio.title.en" }];

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("saveTripperProfileDraft", () => {
  it("reports which fields the server refused", async () => {
    fetchMock.mockResolvedValue(answer(422, { error: "invalid_profile", issues }));
    const error = await saveTripperProfileDraft("u1", completeContent(), 1).catch((e) => e);
    expect(error).toBeInstanceOf(TripperProfileIssuesError);
    expect(error.issues).toEqual(issues);
  });
});

describe("submitTripperProfile", () => {
  it("submits the revision on screen", async () => {
    fetchMock.mockResolvedValue(answer(200, { ok: true }));
    await submitTripperProfile("u1", 7);
    const [url, init] = fetchMock.mock.calls[0];
    expect([url, init.method, init.body]).toEqual([
      "/api/tripper-profiles/u1/submit",
      "POST",
      JSON.stringify({ revision: 7 }),
    ]);
  });

  it("tells a newer draft apart from an incomplete one and from any other failure", async () => {
    fetchMock.mockResolvedValueOnce(answer(409));
    await expect(submitTripperProfile("u1", 7)).rejects.toBeInstanceOf(TripperProfileConflictError);
    fetchMock.mockResolvedValueOnce(answer(422, { issues }));
    await expect(submitTripperProfile("u1", 7)).rejects.toMatchObject({ issues });
    fetchMock.mockResolvedValueOnce(answer(500));
    await expect(submitTripperProfile("u1", 7)).rejects.toThrow("submit_failed");
  });
});

describe("uploadTripperProfileFile", () => {
  it("sends the file in parts under one id and returns its address", async () => {
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) =>
      init.method === "PUT" ? answer(204) : answer(200, { url: "/api/upload/u1/x.mp4" }),
    );
    const file = new File([new Uint8Array(PROFILE_UPLOAD_PART_BYTES + 10)], "a.mp4", { type: "video/mp4" });
    expect(await uploadTripperProfileFile("u1", file, "video")).toBe("/api/upload/u1/x.mp4");

    const urls = fetchMock.mock.calls.map(([url]) => url as string);
    const base = urls[2];
    expect(base).toMatch(/^\/api\/tripper-profiles\/u1\/uploads\/[0-9a-f-]{36}$/);
    expect(urls.slice(0, 2)).toEqual([`${base}?part=0`, `${base}?part=1`]);
    const sizes = fetchMock.mock.calls.slice(0, 2).map(([, init]) => (init.body as Blob).size);
    expect(sizes).toEqual([PROFILE_UPLOAD_PART_BYTES, 10]);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ kind: "video", parts: 2 });
  });

  it("stops at the first part that fails", async () => {
    fetchMock.mockResolvedValue(answer(503));
    const file = new File(["x"], "a.png", { type: "image/png" });
    await expect(uploadTripperProfileFile("u1", file, "image")).rejects.toThrow("upload_failed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("changeTripperProfileUrl", () => {
  it("returns the address that was saved", async () => {
    fetchMock.mockResolvedValue(answer(200, { slug: "ana" }));
    expect(await changeTripperProfileUrl("u1", "ana")).toBe("ana");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/tripper-profiles/u1/url");
  });

  it("says why an address was refused", async () => {
    fetchMock.mockResolvedValue(answer(409, { error: "tripper_slug_taken" }));
    const error = await changeTripperProfileUrl("u1", "ana").catch((e) => e);
    expect(error).toBeInstanceOf(TripperProfileSlugError);
    expect(error.issue).toBe("tripper_slug_taken");
  });
});
