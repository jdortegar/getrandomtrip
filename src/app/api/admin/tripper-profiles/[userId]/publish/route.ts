import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { TRIPPER_PROFILE_MAX_REVIEW_NOTE } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { publishProfile } from "@/lib/tripper-profile/publication.server";

export const dynamic = "force-dynamic";

/**
 * Publishes the saved draft. Body: `{ note?, revision, waitingVersionId }`,
 * the last two as the admin sees them (`waitingVersionId: null` when nothing
 * waits for review).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const note: unknown = body?.note ?? "";
    const revision: unknown = body?.revision;
    const waitingVersionId: unknown = body?.waitingVersionId;
    if (
      typeof note !== "string" ||
      note.length > TRIPPER_PROFILE_MAX_REVIEW_NOTE ||
      typeof revision !== "number" ||
      !Number.isInteger(revision) ||
      revision < 1 ||
      (waitingVersionId !== null && typeof waitingVersionId !== "string")
    ) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }

    const { userId } = await params;
    const result = await publishProfile({
      adminId: auth.adminId,
      note: note.trim(),
      revision,
      userId,
      waitingVersionId,
    });
    if (result.ok) return NextResponse.json({ ok: true });
    switch (result.reason) {
      case "conflict":
        return NextResponse.json({ error: "draft_conflict" }, { status: 409 });
      case "incomplete":
        return NextResponse.json({ error: "incomplete_profile", issues: result.issues }, { status: 422 });
      case "review_changed":
        return NextResponse.json({ error: "review_changed" }, { status: 409 });
    }
  } catch (error) {
    console.error("[admin/tripper-profiles/publish] POST", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
