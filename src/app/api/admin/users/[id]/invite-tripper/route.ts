import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { issueAccessInvite } from "@/lib/auth/accessInviteTokens";
import { isAwaitingActivation } from "@/lib/auth/preparedAccount";
import { sendAccessInviteEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { checkDirectUpgrade } from "@/lib/tripper/proposals.server";

export const dynamic = "force-dynamic";

function resolveLocale(locale: string | null | undefined): "es" | "en" {
  return locale === "en" ? "en" : "es";
}

export async function POST(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const caller = await prisma.user.findUnique({
      select: { id: true, roles: true },
      where: { id: session.user.id },
    });

    if (!caller || !hasRoleAccess(caller, "admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const target = await prisma.user.findUnique({
      where: { id: params.id },
      select: { email: true, emailVerified: true, locale: true, password: true, roles: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // An admin can give the role to a prepared account by hand, and its owner
    // still needs the link to get in.
    const isPrepared = isAwaitingActivation(target);
    if (target.roles.includes("ADMIN") || (target.roles.includes("TRIPPER") && !isPrepared)) {
      return NextResponse.json(
        { error: "User already has TRIPPER or ADMIN role" },
        { status: 400 },
      );
    }

    // Same rule as the direct role change: with an active referring Tripper,
    // the invitation needs an approved proposal.
    const upgrade = await checkDirectUpgrade(params.id);
    if (!upgrade.allowed) {
      return NextResponse.json({ error: upgrade.reason }, { status: 409 });
    }

    const token = await issueAccessInvite(target.email, "TRIPPER");
    sendAccessInviteEmail(
      target.email,
      token,
      resolveLocale(target.locale),
      isPrepared ? "PREPARED_ACCOUNT" : "TRIPPER",
    ); // fire-and-forget

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/users/[id]/invite-tripper] POST", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
