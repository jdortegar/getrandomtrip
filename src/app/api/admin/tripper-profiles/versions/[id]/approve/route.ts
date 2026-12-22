import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { decideProfileVersion } from "@/lib/tripper-profile/reviews.server";

export const dynamic = "force-dynamic";

/** Approves the submitted version, which becomes the published profile. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const { id } = await params;
    const result = await decideProfileVersion(id, auth.adminId, { approve: true });
    if (result.ok) return NextResponse.json({ ok: true });
    return NextResponse.json(
      { error: result.reason },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  } catch (error) {
    console.error("[admin/tripper-profiles/approve] POST", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
