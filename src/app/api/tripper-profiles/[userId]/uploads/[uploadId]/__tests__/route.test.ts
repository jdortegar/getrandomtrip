import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const authorize = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tripper-profile/access.server", () => ({ authorizeProfileAccess: authorize }));

/** One in-memory blob store shared by every feature. */
const blobs = vi.hoisted(() => new Map<string, { data: ArrayBuffer | string; metadata: Record<string, unknown> }>());
vi.mock("@netlify/blobs", () => ({
  getStore: () => ({
    delete: async (key: string) => void blobs.delete(key),
    get: async (key: string) => blobs.get(key)?.data ?? null,
    getWithMetadata: async (key: string) => blobs.get(key) ?? null,
    set: async (key: string, data: ArrayBuffer | string, options?: { metadata?: Record<string, unknown> }) =>
      void blobs.set(key, { data, metadata: options?.metadata ?? {} }),
  }),
}));

import { GET as serve } from "@/app/api/upload/[...path]/route";
import { PROFILE_UPLOAD_PART_BYTES as PART } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { isProfileUploadUrl } from "@/lib/tripper-profile/media-urls";
import { POST, PUT } from "../route";

const UPLOAD_ID = "6f1f7a52-6f0e-4a53-9d1b-0c4a2f1f2c11";
const props = (uploadId = UPLOAD_ID) => ({ params: Promise.resolve({ uploadId, userId: "owner_1" }) });
const base = "http://localhost/api/tripper-profiles/owner_1/uploads/x";
const putPart = (part: number | string, bytes: Uint8Array, uploadId?: string) =>
  PUT(new NextRequest(`${base}?part=${part}`, { body: bytes as BodyInit, method: "PUT" }), props(uploadId));
const finish = (body: unknown) =>
  POST(new NextRequest(base, { body: JSON.stringify(body), method: "POST" }), props());

async function upload(file: Uint8Array, kind: "image" | "video") {
  const parts = Math.max(1, Math.ceil(file.length / PART));
  for (let i = 0; i < parts; i++) {
    const res = await putPart(i, file.subarray(i * PART, (i + 1) * PART));
    if (res.status !== 204) return res;
  }
  return finish({ kind, parts });
}

const photo = (width = 400, height = 300) =>
  sharp({ create: { background: "#0aa", channels: 3, height, width } }).jpeg().toBuffer().then((b) => new Uint8Array(b));
/** An MP4 names its brand first, and each track says what it holds in an `hdlr` box. */
function mp4(size: number, brand = "isom", track = "vide") {
  const bytes = new Uint8Array(size).map((_, i) => i % 251);
  bytes.set([0, 0, 0, 24, ...new TextEncoder().encode(`ftyp${brand}`)]);
  bytes.set(new TextEncoder().encode(`hdlr${"\0".repeat(8)}${track}`), size - 20);
  return bytes;
}
const request = (url: string, range?: string) =>
  serve(new NextRequest(`http://localhost${url}`, { headers: range ? { range } : {} }), {
    params: Promise.resolve({ path: url.replace("/api/upload/", "").split("/") }),
  });

beforeEach(() => {
  blobs.clear();
  authorize.mockResolvedValue({ callerId: "admin", ok: true });
});

describe("profile images", () => {
  it("stores a photo as WebP under the profile's owner, also when an admin uploads it", async () => {
    const res = await upload(await photo(), "image");
    expect(res.status).toBe(200);
    const { url } = await res.json();
    expect(isProfileUploadUrl(url, "owner_1", "image")).toBe(true);
    const served = await request(url);
    expect(served.headers.get("content-type")).toBe("image/webp");
    const meta = await sharp(Buffer.from(await served.arrayBuffer())).metadata();
    expect(meta).toMatchObject({ format: "webp", height: 300, width: 400 });
  });

  it("leaves only the final file", async () => {
    await upload(await photo(), "image");
    expect([...blobs.keys()].filter((key) => key.includes("parts"))).toEqual([]);
    expect(blobs.size).toBe(1);
  });

  it("keeps a photo taken sideways upright", async () => {
    const sideways = await sharp(await photo(400, 300)).withMetadata({ orientation: 6 }).toBuffer();
    const { url } = await (await upload(new Uint8Array(sideways), "image")).json();
    const meta = await sharp(Buffer.from(blobs.get(url.replace("/api/upload/", ""))!.data as ArrayBuffer)).metadata();
    expect(meta).toMatchObject({ height: 400, width: 300 });
  });

  it.each([
    ["an SVG", async () => new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>'), "unsupported_type", 415],
    ["a text file", async () => new TextEncoder().encode("hello"), "unsupported_type", 415],
    ["a video", async () => mp4(1000), "unsupported_type", 415],
    ["a tiny photo", () => photo(100, 400), "image_too_small", 422],
    ["an empty file", async () => new Uint8Array(), "invalid_part", 400],
  ])("refuses %s", async (_what, file, error, status) => {
    const res = await upload(await file(), "image");
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(error);
    expect(blobs.size).toBe(0);
  });

  it("refuses an image over 8 MB", async () => {
    const res = await upload(new Uint8Array(8 * 1024 * 1024 + 1).fill(1), "image");
    expect(res.status).toBe(413);
    expect(blobs.size).toBe(0);
  });
});

describe("profile videos", () => {
  it("stores a video and serves it by range", async () => {
    const file = mp4(PART * 2 + 100);
    const res = await upload(file, "video");
    expect(res.status).toBe(200);
    const { url } = await res.json();
    expect(isProfileUploadUrl(url, "owner_1", "video")).toBe(true);

    const first = await request(url, "bytes=0-");
    expect(first.status).toBe(206);
    expect(first.headers.get("content-range")).toBe(`bytes 0-${PART - 1}/${file.length}`);
    expect(first.headers.get("content-type")).toBe("video/mp4");

    const middle = await request(url, `bytes=${PART + 5}-${PART + 9}`);
    expect(new Uint8Array(await middle.arrayBuffer())).toEqual(file.slice(PART + 5, PART + 10));
    const tail = await request(url, "bytes=-10");
    expect(tail.headers.get("content-range")).toBe(`bytes ${file.length - 10}-${file.length - 1}/${file.length}`);
    expect((await request(url, `bytes=${file.length}-`)).status).toBe(416);
  });

  it("serves the whole video when no range is asked", async () => {
    const file = mp4(PART + 100);
    const { url } = await (await upload(file, "video")).json();
    const res = await request(url);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-length")).toBe(String(file.length));
    expect(Buffer.from(await res.arrayBuffer()).equals(Buffer.from(file))).toBe(true);
  });

  it("accepts WebM and refuses other containers", async () => {
    const webm = new Uint8Array(500);
    webm.set([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84, ...new TextEncoder().encode("webm")]);
    expect((await upload(webm, "video")).status).toBe(415); // no video track, as in an audio file
    webm.set(new TextEncoder().encode("V_VP9"), 200);
    expect((await (await upload(webm, "video")).json()).url).toMatch(/\.webm$/);
    expect((await upload(mp4(500, "qt  "), "video")).status).toBe(415);
    expect((await upload(await photo(), "video")).status).toBe(415);
  });

  it.each([
    ["an iPhone photo", mp4(500, "heic", "pict")],
    ["an audio file", mp4(500, "M4A ", "soun")],
    ["a damaged file", mp4(500, "isom", "    ")],
    ["a Matroska file", new Uint8Array(500).fill(0x1a, 0, 1).fill(0x45, 1, 2).fill(0xdf, 2, 3).fill(0xa3, 3, 4)],
  ])("refuses %s sent as a video", async (_what, file) => {
    expect((await upload(file, "video")).status).toBe(415);
    expect(blobs.size).toBe(0);
  });

  it("refuses a video over 25 MB", async () => {
    const res = await upload(mp4(25 * 1024 * 1024 + 1), "video");
    expect(res.status).toBe(413);
    expect([...blobs.keys()]).toEqual([]);
  });
});

describe("requests", () => {
  it("refuses whoever may not edit the profile", async () => {
    authorize.mockResolvedValue({ ok: false, response: NextResponse.json({}, { status: 403 }) });
    expect((await putPart(0, await photo())).status).toBe(403);
    expect((await finish({ kind: "image", parts: 1 })).status).toBe(403);
    expect(blobs.size).toBe(0);
  });

  it("refuses oversized parts, unknown part numbers and made-up upload ids", async () => {
    expect((await putPart(0, new Uint8Array(PART + 1))).status).toBe(413);
    expect((await putPart(99, new Uint8Array(1))).status).toBe(400);
    expect((await putPart("x", new Uint8Array(1))).status).toBe(400);
    expect((await putPart(0, new Uint8Array(1), "../avatar")).status).toBe(400);
  });

  it("refuses to finish with a missing or short part", async () => {
    await putPart(0, mp4(100));
    expect((await finish({ kind: "video", parts: 2 })).status).toBe(400);
    await putPart(0, mp4(100));
    await putPart(1, new Uint8Array(100));
    expect((await finish({ kind: "video", parts: 2 })).status).toBe(400);
  });

  it.each([{}, { kind: "pdf", parts: 1 }, { kind: "image", parts: 0 }, { kind: "image", parts: 99 }])("refuses %j", async (body) => {
    expect((await finish(body)).status).toBe(400);
  });
});
