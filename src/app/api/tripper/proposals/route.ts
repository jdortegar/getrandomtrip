import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  listReferredTravelers,
  proposeTraveler,
} from "@/lib/tripper/proposals.server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

const REFUSAL_STATUS = {
  not_tripper: 403,
  not_referred: 403,
  already_tripper: 409,
  already_pending: 409,
} as const;

/** The caller's referred travelers and the state of each proposal (name only). */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }
    // Non-Trippers have no referred travelers to propose; the service filters
    // by the caller's own id, so this is safe without a role check.
    const travelers = await listReferredTravelers(session.user.id);
    return NextResponse.json({ travelers }, { headers: NO_STORE });
  } catch (error) {
    console.error("[tripper/proposals] GET", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    const userId = (body as { userId?: unknown } | null)?.userId;
    if (typeof userId !== "string" || userId.length === 0) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    // The proposer is always the session user, never a body field.
    const result = await proposeTraveler({ proposerId: session.user.id, userId });
    if (result.ok) {
      return NextResponse.json({ proposal: result.proposal }, { status: 201 });
    }
    return NextResponse.json(
      { error: result.reason },
      { status: REFUSAL_STATUS[result.reason] },
    );
  } catch (error) {
    console.error("[tripper/proposals] POST", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
