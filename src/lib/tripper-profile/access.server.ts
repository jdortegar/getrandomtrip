import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { prisma } from "@/lib/prisma";

export type ProfileAccess =
  | { callerId: string; isAdmin: boolean; ok: true }
  | { ok: false; response: NextResponse };

function deny(error: string, status: number): ProfileAccess {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

/**
 * Only the Tripper and admins can read or change a profile draft. An admin can
 * open anyone's, also before that person is a Tripper. Roles come from the
 * database, never from the session, which can be out of date.
 */
export async function authorizeProfileAccess(ownerId: string): Promise<ProfileAccess> {
  const session = await getServerSession(authOptions);
  const callerId = session?.user?.id;
  if (!callerId) return deny("unauthorized", 401);

  const caller = await prisma.user.findUnique({
    select: { roles: true },
    where: { id: callerId },
  });
  // hasRoleAccess counts an admin as a Tripper too.
  if (!caller || !hasRoleAccess(caller, callerId === ownerId ? "tripper" : "admin")) {
    return deny("forbidden", 403);
  }
  return { callerId, isAdmin: hasRoleAccess(caller, "admin"), ok: true };
}
