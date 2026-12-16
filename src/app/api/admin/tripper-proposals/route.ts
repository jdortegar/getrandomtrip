import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { listAdminProposals } from "@/lib/tripper/proposal-decisions.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.errorResponse;

  try {
    const proposals = await listAdminProposals();
    return NextResponse.json({ proposals });
  } catch (error) {
    console.error("[admin/tripper-proposals] GET", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
