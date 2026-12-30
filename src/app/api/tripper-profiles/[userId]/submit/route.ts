import { NextRequest, NextResponse } from "next/server";
import { authorizeProfileAccess } from "@/lib/tripper-profile/access.server";
import { getProfileDraft } from "@/lib/tripper-profile/drafts.server";
import { submitProfileForReview, withdrawProfileFromReview } from "@/lib/tripper-profile/reviews.server";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ userId: string }>;
}

/** Sends the saved draft for review. Body: `{ revision }`, the one on screen. */
export async function POST(request: NextRequest, { params }: RouteContext) {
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

/** Takes the profile out of review so its owner can edit again. Answers with the draft, which an admin may have corrected. */
export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;
    if (access.callerId !== userId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    await withdrawProfileFromReview(userId);
    const draft = await getProfileDraft(userId);
    if (!draft) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(draft);
  } catch (error) {
    console.error("[tripper-profiles/submit] DELETE", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
