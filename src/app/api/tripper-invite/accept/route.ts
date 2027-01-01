import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  consumeAccessInvite,
  grantAccessAndCleanup,
  peekAccessInvite,
} from "@/lib/auth/accessInviteTokens";
import { isAwaitingActivation } from "@/lib/auth/preparedAccount";
import { isValidPassword } from "@/lib/validation/password";

export const dynamic = "force-dynamic";

/**
 * Accepts an invitation for an existing account. When an admin prepared the
 * account, its owner also chooses a password here; everything that can fail is
 * checked before the link is used up.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password, token } = body;

    if (!token || typeof token !== "string") {
      return NextResponse.json({ reason: "invalid" }, { status: 400 });
    }

    const invite = await peekAccessInvite(token);

    if (!invite.ok) {
      return NextResponse.json({ reason: invite.reason }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: invite.email },
      select: { emailVerified: true, id: true, password: true },
    });

    if (!user) {
      // Defensive guard — the accept page peeks first and routes users with
      // no existing account to the register form instead of this endpoint.
      return NextResponse.json({ reason: "no_account" }, { status: 409 });
    }

    const needsPassword = isAwaitingActivation(user);
    if (needsPassword && !isValidPassword(password)) {
      return NextResponse.json({ reason: "weak_password" }, { status: 400 });
    }
    const hashedPassword = needsPassword ? await bcrypt.hash(password, 10) : null;

    const result = await consumeAccessInvite(token);

    if (!result.ok) {
      return NextResponse.json({ reason: result.reason }, { status: 400 });
    }

    if (hashedPassword) {
      // The link arrived in the inbox, so it also proves the email. The nulls
      // in `where` keep a password or a Google sign-in that got here first.
      await prisma.user.updateMany({
        data: { emailVerified: new Date(), password: hashedPassword },
        where: { emailVerified: null, id: user.id, password: null },
      });
    }

    await grantAccessAndCleanup(user.id, result.email, result.kind);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[tripper-invite/accept] POST", error);
    return NextResponse.json({ reason: "invalid" }, { status: 400 });
  }
}
