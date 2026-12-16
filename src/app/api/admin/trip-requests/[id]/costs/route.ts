import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadAdminBookingCommission, saveBookingCosts } from "@/lib/tripper/booking-commission.server";
import { parseCostsRequest } from "@/lib/tripper/booking-costs";

export const dynamic = "force-dynamic";
// Costs and internal notes are private to admins.
const headers = { "Cache-Control": "private, no-store" };

interface Context {
  params: Promise<{ id: string }>;
}

/** Costs and computed commissions of a booking. `commission` is null for a booking paid before the system. */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { id } = await params;
    return NextResponse.json({ commission: await loadAdminBookingCommission(id) }, { headers });
  } catch (error) {
    console.error("Error loading booking costs:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}

/**
 * Saves costs (partial allowed), finalizes them (`action: "finalize"`) or
 * reopens final ones (`action: "reopen"`). A sent amount replaces, null clears.
 */
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;
    const { id } = await params;
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = parseCostsRequest(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: "invalid_request", fields: parsed.errors }, { status: 400, headers });
    }
    const result = await saveBookingCosts(id, parsed, { id: auth.adminId });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, ...(result.fields ? { fields: result.fields } : {}) },
        { status: result.status, headers },
      );
    }
    return NextResponse.json({ commission: result.commission }, { headers });
  } catch (error) {
    console.error("Error saving booking costs:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  }
}
