import { NextRequest, NextResponse } from "next/server";
import { PROFILE_UPLOAD_PART_BYTES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { authorizeProfileAccess } from "@/lib/tripper-profile/access.server";
import {
  PROFILE_UPLOAD_MAX_PARTS,
  finishUpload,
  storeUploadPart,
  type ProfileUploadError,
} from "@/lib/tripper-profile/uploads.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ uploadId: string; userId: string }>;
}

const ERROR_STATUS: Record<ProfileUploadError, number> = {
  file_too_large: 413,
  image_too_small: 422,
  invalid_part: 400,
  unsupported_type: 415,
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Stores one part (`?part=0`, raw bytes) of a file the browser is sending under its own UUID. */
export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const { uploadId, userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;

    const part = request.nextUrl.searchParams.get("part") ?? "";
    if (!UUID.test(uploadId) || !/^\d$/.test(part) || Number(part) >= PROFILE_UPLOAD_MAX_PARTS) {
      return refuse("invalid_part", 400);
    }
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0) return refuse("invalid_part", 400);
    if (bytes.byteLength > PROFILE_UPLOAD_PART_BYTES) return refuse("file_too_large", 413);

    await storeUploadPart(userId, uploadId, Number(part), bytes);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[tripper-profiles/uploads] PUT", error);
    return refuse("storage_unavailable", 503);
  }
}

/** Body `{ kind: "image" | "video", parts }`: checks the whole file and answers with its URL. */
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { uploadId, userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null);
    const kind: unknown = body?.kind;
    const parts: unknown = body?.parts;
    if (
      !UUID.test(uploadId) ||
      (kind !== "image" && kind !== "video") ||
      typeof parts !== "number" ||
      !Number.isInteger(parts) ||
      parts < 1 ||
      parts > PROFILE_UPLOAD_MAX_PARTS
    ) {
      return refuse("invalid_request", 400);
    }

    const result = await finishUpload(userId, uploadId, kind, parts);
    if (!result.ok) return refuse(result.error, ERROR_STATUS[result.error]);
    return NextResponse.json({ url: result.url });
  } catch (error) {
    console.error("[tripper-profiles/uploads] POST", error);
    return refuse("storage_unavailable", 503);
  }
}
