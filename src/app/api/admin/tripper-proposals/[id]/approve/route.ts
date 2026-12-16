import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { approveProposal } from "@/lib/tripper/proposal-decisions.server";

export const dynamic = "force-dynamic";

const STATUS: Record<string, number> = {
  not_found: 404,
  already_decided: 409,
  already_tripper: 409,
  not_approved: 409,
  // The decision is saved but the invitation email failed: an admin can resend.
  email_failed: 502,
};

export async function POST(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.errorResponse;

  try {
    const { id } = await props.params;
    const result = await approveProposal(id, auth.adminId);
    if (result.ok) return NextResponse.json({ ok: true });
    return NextResponse.json(
      { error: result.reason },
      { status: STATUS[result.reason] ?? 400 },
    );
  } catch (error) {
    console.error("[admin/tripper-proposals/[id]/approve] POST", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
