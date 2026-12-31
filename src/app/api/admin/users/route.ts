import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { getAccessInviteStatuses } from "@/lib/auth/accessInviteTokens";
import { isAwaitingActivation } from "@/lib/auth/preparedAccount";
import { prisma } from "@/lib/prisma";
import { ensureTripperSlug } from "@/lib/tripper/ensure-slug.server";
import { isUniqueConflict } from "@/lib/tripper/slug.server";
import { isValidEmail } from "@/lib/validation/email";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_NAME_LENGTH = 120;

export async function GET(request: NextRequest) {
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

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, Number(searchParams.get("limit")) || DEFAULT_LIMIT),
    );
    const searchParam = searchParams.get("search");
    const where = searchParam
      ? { name: { contains: searchParam, mode: "insensitive" as const } }
      : undefined;

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          avatarUrl: true,
          commission: true,
          createdAt: true,
          email: true,
          emailVerified: true,
          id: true,
          name: true,
          password: true,
          roles: true,
          tripperSlug: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    const inviteStatuses = await getAccessInviteStatuses(
      rows.map((u) => u.email),
    );
    // The password hash never leaves the server.
    const users = rows.map(({ emailVerified, password, ...u }) => ({
      ...u,
      isAwaitingActivation: isAwaitingActivation({ emailVerified, password }),
      inviteStatus: inviteStatuses.get(u.email) ?? null,
    }));

    return NextResponse.json({ users, total, page, limit });
  } catch (error) {
    console.error("[admin/users] GET", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * Creates an account for someone who will be a Tripper, so an admin can prepare
 * their profile first. Nobody can sign in to it, and no email is sent, until
 * the admin sends the invitation (`[id]/invite-tripper`).
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const caller = await prisma.user.findUnique({
      select: { id: true, roles: true },
      where: { id: session.user.id },
    });
    if (!caller || !hasRoleAccess(caller, "admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as { email?: unknown; name?: unknown } | null;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name || name.length > MAX_NAME_LENGTH) return NextResponse.json({ error: "invalid_name" }, { status: 400 });
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!isValidEmail(email)) return NextResponse.json({ error: "invalid_email" }, { status: 400 });

    // Older accounts keep the capitals they registered with. The comparison is
    // repeated here because `_` matches any character in this kind of query.
    const similar = await prisma.user.findMany({
      select: { email: true },
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (similar.some((user) => user.email.toLowerCase() === email)) {
      return NextResponse.json({ error: "user_exists" }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: { email, hiddenUntilProfileApproved: true, name, roles: ["TRAVELER"] },
      select: { id: true },
    });
    await ensureTripperSlug(user.id);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (isUniqueConflict(error)) return NextResponse.json({ error: "user_exists" }, { status: 409 });
    console.error("[admin/users] POST", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
