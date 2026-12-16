import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadPayoutsOverview } from "@/lib/tripper/commission-payouts.server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

/** Every Tripper with something to pay, deduct or already paid. Admin only. */
export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    return NextResponse.json(await loadPayoutsOverview(), { headers });
  } catch (error) {
    console.error("Error loading commission payouts:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}
