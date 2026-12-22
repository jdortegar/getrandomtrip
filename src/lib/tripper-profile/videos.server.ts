import { NextResponse } from "next/server";
import { PROFILE_UPLOAD_PART_BYTES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { PROFILE_VIDEO_FEATURE } from "@/lib/tripper-profile/media-urls";
import {
  getMediaArrayBuffer,
  getMediaBlobWithMetadata,
  getMediaWriteStore,
} from "@/lib/upload/mediaStores";

/**
 * A video is stored in parts, plus one blob under its own key that says how
 * many bytes there are. Players ask for ranges, and each answer comes from a
 * single part: Netlify limits a response to 20 MB, and a video can have 25.
 */
const partKey = (key: string, index: number) => `${key}.${index}`;

export async function storeProfileVideo(
  key: string,
  parts: ArrayBuffer[],
  contentType: string,
): Promise<void> {
  const store = getMediaWriteStore(PROFILE_VIDEO_FEATURE);
  await Promise.all(parts.map((part, index) => store.set(partKey(key, index), part)));
  const size = parts.reduce((total, part) => total + part.byteLength, 0);
  // Written last, so a video is never served with a part missing.
  await store.set(key, "video", { metadata: { contentType, size } });
}

/** First and last byte asked for; null when the header cannot be satisfied. */
function parseRange(header: string, size: number): { end: number; start: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const last = size - 1;
  const range = match[1]
    ? { end: match[2] ? Math.min(Number(match[2]), last) : last, start: Number(match[1]) }
    : { end: last, start: Math.max(0, size - Number(match[2])) };
  return range.start <= range.end ? range : null;
}

export async function serveProfileVideo(key: string, range: string | null): Promise<NextResponse> {
  const manifest = await getMediaBlobWithMetadata(key, PROFILE_VIDEO_FEATURE);
  const size = Number(manifest?.metadata.size);
  if (!manifest || !Number.isInteger(size)) return new NextResponse("Not Found", { status: 404 });

  const loadPart = async (index: number): Promise<Uint8Array<ArrayBuffer>> => {
    const part = await getMediaArrayBuffer(partKey(key, index), PROFILE_VIDEO_FEATURE);
    if (!part) throw new Error("Profile video part is missing");
    return new Uint8Array(part as ArrayBuffer);
  };
  const headers = {
    "Accept-Ranges": "bytes",
    // Private: a CDN that keys on the path alone could reuse one range for another.
    "Cache-Control": "private, max-age=31536000, immutable",
    "Content-Type": String(manifest.metadata.contentType),
    "X-Content-Type-Options": "nosniff",
  };

  if (!range) {
    const partCount = Math.ceil(size / PROFILE_UPLOAD_PART_BYTES);
    let next = 0;
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (next === partCount) return controller.close();
        controller.enqueue(await loadPart(next++));
      },
    });
    return new NextResponse(body, { headers: { ...headers, "Content-Length": String(size) } });
  }

  const asked = parseRange(range, size);
  if (!asked) {
    return new NextResponse(null, { headers: { "Content-Range": `bytes */${size}` }, status: 416 });
  }
  const index = Math.floor(asked.start / PROFILE_UPLOAD_PART_BYTES);
  const offset = index * PROFILE_UPLOAD_PART_BYTES;
  const part = await loadPart(index);
  // A server may answer with less than was asked; the player requests the rest.
  const end = Math.min(asked.end, offset + part.byteLength - 1);
  return new NextResponse(part.slice(asked.start - offset, end - offset + 1), {
    headers: {
      ...headers,
      "Content-Length": String(end - asked.start + 1),
      "Content-Range": `bytes ${asked.start}-${end}/${size}`,
    },
    status: 206,
  });
}
