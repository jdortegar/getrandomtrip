import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { TRIPPER_PROFILE_MAX_REVIEW_NOTE } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { decideProfileVersion } from "@/lib/tripper-profile/reviews.server";

export const dynamic = "force-dynamic";

/** Sends the version back to the Tripper. Body: `{ note }`, what to change. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const note = typeof body?.note === "string" ? body.note.trim() : "";
    if (!note || note.length > TRIPPER_PROFILE_MAX_REVIEW_NOTE) {
      return NextResponse.json({ error: "invalid_note" }, { status: 422 });
    }

    const { id } = await params;
    const result = await decideProfileVersion(id, auth.adminId, { approve: false, note });
    if (result.ok) return NextResponse.json({ ok: true });
    return NextResponse.json(
      { error: result.reason },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  } catch (error) {
    console.error("[admin/tripper-profiles/request-changes] POST", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
