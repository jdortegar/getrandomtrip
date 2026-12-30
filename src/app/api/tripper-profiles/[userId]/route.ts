import { NextRequest, NextResponse } from "next/server";
import { authorizeProfileAccess } from "@/lib/tripper-profile/access.server";
import { getProfileDraft, saveProfileDraft } from "@/lib/tripper-profile/drafts.server";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ userId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;

    const draft = await getProfileDraft(userId);
    if (!draft) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(draft);
  } catch (error) {
    console.error("[tripper-profiles] GET", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}

/** Body: `{ content, revision }`, where revision is the one the editor loaded. */
export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null);
    const revision: unknown = body?.revision;
    if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }

    const result = await saveProfileDraft({
      baseRevision: revision,
      canEditInReview: access.isAdmin,
      content: body.content,
      editorId: access.callerId,
      userId,
    });
    if (result.ok) {
      return NextResponse.json({ revision: result.revision, savedAt: result.savedAt });
    }
    switch (result.reason) {
      case "conflict":
        return NextResponse.json({ error: "draft_conflict" }, { status: 409 });
      case "in_review":
        return NextResponse.json({ error: "profile_in_review" }, { status: 423 });
      case "invalid":
        return NextResponse.json(
          { error: "invalid_profile", issues: result.issues },
          { status: 422 },
        );
      case "not_found":
        return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
  } catch (error) {
    console.error("[tripper-profiles] PUT", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
