import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { retryManualRefundSync } from "@/lib/tripper/manual-landing.server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

interface Context {
  params: Promise<{ id: string }>;
}

/** Reads the Stripe refunds of a hand-made commission record again, after a failed first sync. */
export async function POST(_request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { id } = await params;
    const result = await retryManualRefundSync(id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers });
    return NextResponse.json({ refundsConfirmed: result.refundsConfirmed }, { headers });
  } catch (error) {
    console.error("Error retrying refund sync:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}
