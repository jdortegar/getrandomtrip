import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { confirmFreeBooking } from "@/lib/payments/free-booking.server";
import { getStripe } from "@/lib/stripe";
import type { ConfirmFreeResponse } from "@/types/payments";

export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/confirm-free
 *
 * Books a single-payer trip whose promo code brings the server-computed total
 * to USD 0, without any Stripe charge. Idempotent per trip.
 *
 * Body: { tripId: string }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    let tripId: unknown;
    try {
      ({ tripId } = await request.json());
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (typeof tripId !== "string" || !tripId) {
      return NextResponse.json({ error: "tripId is required" }, { status: 400 });
    }
    const result = await confirmFreeBooking({
      stripe: getStripe(),
      tripId,
      userId: session.user.id,
    });
    if (!result.ok) {
      const { ok: _ok, status, ...body } = result;
      return NextResponse.json(body, { status });
    }
    return NextResponse.json({ confirmed: true, tripId: result.tripId } satisfies ConfirmFreeResponse);
  } catch (error) {
    console.error("Free booking confirmation failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 },
    );
  }
}
