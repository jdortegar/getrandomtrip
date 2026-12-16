import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadManualLandingState, setManualLandingTripper } from "@/lib/tripper/manual-landing.server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

interface Context {
  params: Promise<{ id: string }>;
}

/** What an admin may do about the Landing Tripper of a booking, and the active Trippers to pick from. */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { id } = await params;
    const state = await loadManualLandingState(id);
    if (!state) return NextResponse.json({ error: "trip_not_found" }, { status: 404, headers });
    return NextResponse.json(state, { headers });
  } catch (error) {
    console.error("Error loading manual Landing Tripper state:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}

/**
 * Sets, corrects or removes the Landing Tripper of a booking paid before the
 * commission system. Body: `{ tripperId: string | null }` (null removes).
 */
export async function PUT(request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { id } = await params;
    const body = (await request.json().catch(() => undefined)) as { tripperId?: unknown } | undefined;
    const tripperId = body?.tripperId;
    if (tripperId !== null && (typeof tripperId !== "string" || tripperId.trim() === "")) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400, headers });
    }
    const result = await setManualLandingTripper(id, tripperId, { id: auth.adminId });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers });
    return NextResponse.json({ refundsConfirmed: result.refundsConfirmed }, { headers });
  } catch (error) {
    console.error("Error setting manual Landing Tripper:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}
