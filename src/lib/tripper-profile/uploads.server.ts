import { randomUUID } from "node:crypto";
import sharp from "sharp";
import {
  PROFILE_UPLOAD_PART_BYTES,
  TRIPPER_PROFILE_MAX_IMAGE_BYTES,
  TRIPPER_PROFILE_MAX_VIDEO_BYTES,
  TRIPPER_PROFILE_MIN_IMAGE_SIDE,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { withEnvironmentUploadPrefix } from "@/lib/deployment";
import {
  PROFILE_IMAGE_FEATURE,
  PROFILE_PARTS_FEATURE,
  PROFILE_VIDEO_FEATURE,
} from "@/lib/tripper-profile/media-urls";
import { storeProfileVideo } from "@/lib/tripper-profile/videos.server";
import { deleteMediaBlob, getMediaArrayBuffer, getMediaWriteStore } from "@/lib/upload/mediaStores";

export type ProfileUploadError =
  | "file_too_large"
  | "image_too_small"
  | "invalid_part"
  | "unsupported_type";

export type ProfileUploadResult =
  | { error: ProfileUploadError; ok: false }
  | { ok: true; url: string };

export const PROFILE_UPLOAD_MAX_PARTS = Math.ceil(
  TRIPPER_PROFILE_MAX_VIDEO_BYTES / PROFILE_UPLOAD_PART_BYTES,
);

/** Longest side kept for a photo; the largest slot on the page is 1800 px wide. */
const MAX_IMAGE_SIDE = 2000;
const IMAGE_FORMATS = new Set<string | undefined>(["jpeg", "png", "webp"]);

const partKey = (ownerId: string, uploadId: string, index: number) =>
  `${ownerId}/${PROFILE_PARTS_FEATURE}/${withEnvironmentUploadPrefix(`${uploadId}-${index}`)}`;

export async function storeUploadPart(
  ownerId: string,
  uploadId: string,
  index: number,
  bytes: ArrayBuffer,
): Promise<void> {
  await getMediaWriteStore(PROFILE_PARTS_FEATURE).set(partKey(ownerId, uploadId, index), bytes);
}

/** The container a file really has, whatever its name or declared type says. */
function detectVideo(bytes: Uint8Array): { contentType: string; extension: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  // "qt  " is QuickTime (.mov), which most browsers cannot play.
  if (ascii(4, 8) === "ftyp" && ascii(8, 12) !== "qt  ") {
    return { contentType: "video/mp4", extension: "mp4" };
  }
  if ([0x1a, 0x45, 0xdf, 0xa3].every((byte, i) => bytes[i] === byte)) {
    return { contentType: "video/webm", extension: "webm" };
  }
  return null;
}

const newKey = (ownerId: string, feature: string, extension: string) =>
  `${ownerId}/${feature}/${withEnvironmentUploadPrefix(`${randomUUID()}.${extension}`)}`;

async function storeImage(ownerId: string, parts: ArrayBuffer[]): Promise<ProfileUploadResult> {
  const file = Buffer.concat(parts.map((part) => Buffer.from(part)));
  const metadata = await sharp(file).metadata().catch(() => null);
  if (!metadata || !IMAGE_FORMATS.has(metadata.format)) {
    return { error: "unsupported_type", ok: false };
  }
  if (Math.min(metadata.width, metadata.height) < TRIPPER_PROFILE_MIN_IMAGE_SIDE) {
    return { error: "image_too_small", ok: false };
  }
  const webp = await sharp(file)
    .rotate() // applies the camera's orientation, which WebP output would lose
    .resize(MAX_IMAGE_SIDE, MAX_IMAGE_SIDE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => null);
  // The header was fine but the picture itself is damaged.
  if (!webp) return { error: "unsupported_type", ok: false };

  const key = newKey(ownerId, PROFILE_IMAGE_FEATURE, "webp");
  await getMediaWriteStore(PROFILE_IMAGE_FEATURE).set(key, new Uint8Array(webp).buffer, {
    metadata: { contentType: "image/webp" },
  });
  return { ok: true, url: `/api/upload/${key}` };
}

async function storeVideo(ownerId: string, parts: ArrayBuffer[]): Promise<ProfileUploadResult> {
  const video = detectVideo(new Uint8Array(parts[0]));
  if (!video) return { error: "unsupported_type", ok: false };
  const key = newKey(ownerId, PROFILE_VIDEO_FEATURE, video.extension);
  await storeProfileVideo(key, parts, video.contentType);
  return { ok: true, url: `/api/upload/${key}` };
}

/**
 * Checks the uploaded parts as one file and stores it under a new address, so
 * a stored file never changes. The parts are removed in every case.
 */
export async function finishUpload(
  ownerId: string,
  uploadId: string,
  kind: "image" | "video",
  partCount: number,
): Promise<ProfileUploadResult> {
  const keys = Array.from({ length: partCount }, (_, index) => partKey(ownerId, uploadId, index));
  try {
    const stored = await Promise.all(
      keys.map((key) => getMediaArrayBuffer(key, PROFILE_PARTS_FEATURE)),
    );
    const parts = stored.filter((part): part is ArrayBuffer => !!part);
    const areFull = parts
      .slice(0, -1)
      .every((part) => part.byteLength === PROFILE_UPLOAD_PART_BYTES);
    if (parts.length !== partCount || !areFull) return { error: "invalid_part", ok: false };

    const size = parts.reduce((total, part) => total + part.byteLength, 0);
    const limit =
      kind === "image" ? TRIPPER_PROFILE_MAX_IMAGE_BYTES : TRIPPER_PROFILE_MAX_VIDEO_BYTES;
    if (size > limit) return { error: "file_too_large", ok: false };
    return await (kind === "image" ? storeImage : storeVideo)(ownerId, parts);
  } finally {
    const cleanup = await Promise.allSettled(
      keys.map((key) => deleteMediaBlob(key, PROFILE_PARTS_FEATURE)),
    );
    if (cleanup.some((result) => result.status === "rejected")) {
      console.error("[tripper-profiles/uploads] could not remove every part of", uploadId);
    }
  }
}
