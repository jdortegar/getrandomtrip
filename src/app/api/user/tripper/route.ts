import { refreshPublicContent } from "@/lib/cache/publicContent";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateUniqueTripperSlug,
  getTripperSettingsExtras,
} from "@/lib/db/tripper-queries";
import {
  TRIPPER_SLUG_ISSUE_STATUS,
  findTripperSlugIssue,
  isUniqueConflict,
} from "@/lib/tripper/slug.server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getTripperSettingsExtras(session.user.id);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Error fetching tripper profile:", error);
    const detail = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Internal server error: ${detail}` },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Authorize from the roles stored in the database, never the session
    // claim (it can be stale or, for a fresh invitation, not yet refreshed).
    // This endpoint only edits the profile of an existing Tripper: the role is
    // granted by invitation acceptance, invited sign-up (register / Google) or
    // the admin endpoint, never here.
    const existing = await prisma.user.findUnique({
      select: { name: true, roles: true, tripperSlug: true },
      where: { id: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!existing.roles.includes("TRIPPER")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const {
      bio,
      heroImage,
      heroImageOriginal,
      location,
      nickname,
      socialLinks,
      tierLevel,
      destinations,
      tripperSlug: requestedSlug,
      availableTypes,
    } = body;
    // `commission` is deliberately NOT read from the body: it is admin-owned
    // and writable only via PATCH /api/admin/users/[id].

    // Validate required fields for trippers (tripperSlug is optional — we
    // derive one from the user's name below if they didn't provide it).
    // Commission is no longer a client-supplied field, so it is not part of
    // this check — the shared `?? 0.15` default covers a tripper with no
    // assigned rate.
    if (!Array.isArray(availableTypes) || availableTypes.length === 0) {
      return NextResponse.json(
        { error: "availableTypes must be a non-empty array" },
        { status: 400 },
      );
    }

    // Without a new URL, keep the stored one (an admin may have changed it
    // since this page was opened); generate one only when there is none.
    let tripperSlug: string;
    if (requestedSlug) {
      const issue = await findTripperSlugIssue(requestedSlug, session.user.id);
      if (issue) {
        return NextResponse.json(
          { error: issue },
          { status: TRIPPER_SLUG_ISSUE_STATUS[issue] },
        );
      }
      tripperSlug = requestedSlug;
    } else {
      tripperSlug =
        existing.tripperSlug ??
        (await generateUniqueTripperSlug(existing.name, session.user.id));
    }

    // Update user with tripper data
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        bio,
        heroImage,
        heroImageOriginal:
          typeof heroImageOriginal === "string" ? heroImageOriginal : undefined,
        location,
        nickname,
        socialLinks,
        tierLevel,
        destinations,
        tripperSlug,
        availableTypes,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        roles: true,
        bio: true,
        heroImage: true,
        heroImageOriginal: true,
        isActive: true,
        location: true,
        nickname: true,
        socialLinks: true,
        tierLevel: true,
        destinations: true,
        tripperSlug: true,
        commission: true,
        availableTypes: true,
        interests: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    refreshPublicContent();
    return NextResponse.json({
      user: {
        ...updatedUser,
        socialLinks: Array.isArray(updatedUser.socialLinks)
          ? updatedUser.socialLinks
          : [],
      },
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: "tripper_slug_taken" }, { status: 409 });
    }
    console.error("Error updating tripper profile:", error);
    const detail = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Internal server error: ${detail}` },
      { status: 500 },
    );
  }
}
