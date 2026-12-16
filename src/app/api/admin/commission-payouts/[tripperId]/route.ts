import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { parsePayoutRequest } from "@/lib/tripper/commission-payout-request";
import { loadAdminTripperPayouts, recordCommissionPayout } from "@/lib/tripper/commission-payouts.server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

interface Context {
  params: Promise<{ tripperId: string }>;
}

/** One Tripper's payable lines, deductions and past payouts. Admin only. */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { tripperId } = await params;
    const detail = await loadAdminTripperPayouts(tripperId);
    if (!detail) return NextResponse.json({ error: "tripper_not_found" }, { status: 404, headers });
    return NextResponse.json(detail, { headers });
  } catch (error) {
    console.error("Error loading Tripper payouts:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}

/**
 * Records a payout the admin already made through Stripe or Mercury. Nothing is
 * sent to Stripe and no email goes out.
 * Body: `{ items: [{ tripRequestId, role }], expectedTotalCents, method, reference, payoutDate: "YYYY-MM-DD" }`.
 */
export async function POST(request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { tripperId } = await params;
    const parsed = parsePayoutRequest(await request.json().catch(() => undefined));
    if (!parsed.ok) {
      return NextResponse.json({ error: "invalid_request", fields: parsed.fields }, { status: 400, headers });
    }
    const result = await recordCommissionPayout(tripperId, parsed.value, { id: auth.adminId });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers });
    return NextResponse.json({ payout: result.payout }, { status: 201, headers });
  } catch (error) {
    console.error("Error recording commission payout:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}
