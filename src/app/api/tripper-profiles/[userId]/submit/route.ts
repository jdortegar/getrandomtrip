import { NextRequest, NextResponse } from "next/server";
import { authorizeProfileAccess } from "@/lib/tripper-profile/access.server";
import { submitProfileForReview } from "@/lib/tripper-profile/reviews.server";

export const dynamic = "force-dynamic";

/** Sends the saved draft for review. Body: `{ revision }`, the one on screen. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const { userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;
    // Submitting asks an admin for approval, so it only makes sense for the owner.
    if (access.callerId !== userId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const revision: unknown = body?.revision;
    if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }

    const result = await submitProfileForReview(userId, revision);
    if (result.ok) return NextResponse.json({ ok: true });
    if (result.reason === "conflict") {
      return NextResponse.json({ error: "draft_conflict" }, { status: 409 });
    }
    return NextResponse.json(
      { error: "incomplete_profile", issues: result.issues },
      { status: 422 },
    );
  } catch (error) {
    console.error("[tripper-profiles/submit] POST", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
