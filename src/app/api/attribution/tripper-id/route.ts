import { NextRequest, NextResponse } from "next/server";
import { findTripperIdBySlug } from "@/lib/tripper/attribution-server";

export const dynamic = "force-dynamic";

/**
 * GET ?slug= -> { id: string | null }. Used by the proxy (`src/proxy.ts`),
 * which cannot query the database, to store a Tripper's ID instead of their
 * URL in the attribution cookies. The ID is already public (blog links).
 * A database failure answers 500, so the proxy can tell it from "not found".
 */
export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug");
  const id = slug ? await findTripperIdBySlug(slug) : null;
  return NextResponse.json({ id }, { headers: { "cache-control": "no-store" } });
}
