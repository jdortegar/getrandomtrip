import { refreshPublicContent } from "@/lib/cache/publicContent";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { prisma } from "@/lib/prisma";
import { deleteExperienceIfAllowed } from "@/lib/experiences/deletion";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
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

    const body = (await request.json()) as {
      isActive?: unknown;
      isFeatured?: unknown;
      status?: unknown;
    };
    const data: { isActive?: boolean; isFeatured?: boolean; status?: "ARCHIVED" } = {};
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (typeof body.isFeatured === "boolean") data.isFeatured = body.isFeatured;
    // Only ARCHIVED is accepted here — this route is not a general status
    // transition endpoint; PENDING_REVIEW/PENDING_TRIPPER_REVIEW/ACTIVE
    // transitions go through the dedicated review workflow routes.
    if (body.status === "ARCHIVED") data.status = "ARCHIVED";
    if (
      !("isActive" in data) &&
      !("isFeatured" in data) &&
      !("status" in data)
    ) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 },
      );
    }

    const experience = await prisma.experience.update({
      data,
      select: {
        id: true,
        isActive: true,
        isFeatured: true,
        status: true,
        updatedAt: true,
      },
      where: { id: params.id },
    });

    refreshPublicContent();
    return NextResponse.json({ experience });
  } catch (error) {
    console.error("[admin/experiences/[id]] PATCH", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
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

    // Same rule as the tripper DELETE: only never-booked experiences outside
    // review can be hard-deleted; booked ones are archived instead.
    const result = await deleteExperienceIfAllowed(params.id);
    if (!result.ok) {
      return result.reason === "not_found"
        ? NextResponse.json({ error: "Experience not found" }, { status: 404 })
        : NextResponse.json(
            { error: "Experience cannot be deleted", reason: result.reason },
            { status: 409 },
          );
    }

    refreshPublicContent();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[admin/experiences] DELETE", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
