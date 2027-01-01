import { refreshPublicContent } from "@/lib/cache/publicContent";
import { xsedPublicationData } from "@/lib/xsed/publish";
import { XSED_EXPERIENCE_WHERE } from "@/lib/experiences/xsedExperience";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";

import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { prisma } from "@/lib/prisma";
import { canPublishXsedDrop, resolveXsedPublishFields } from "@/lib/helpers/xsed-form";
import { buildRevealAt } from "@/lib/xsed/revealAt";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

// ── Auth guard ─────────────────────────────────────────────────────────────
type AdminAuthResult =
  | { ok: false; errorResponse: NextResponse }
  | { ok: true; adminId: string };

async function requireAdmin(): Promise<AdminAuthResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return {
      ok: false,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  const caller = await prisma.user.findUnique({
    select: { id: true, roles: true },
    where: { id: session.user.id },
  });
  if (!caller || !hasRoleAccess(caller, "admin")) {
    return {
      ok: false,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, adminId: session.user.id };
}

// ── Helpers ────────────────────────────────────────────────────────────────
type NullableJson = Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue;

function safeJsonParse(value: unknown): NullableJson {
  if (value === undefined || value === null || value === "") return Prisma.JsonNull;
  if (typeof value !== "string") return value as Prisma.InputJsonValue;
  try {
    return JSON.parse(value) as Prisma.InputJsonValue;
  } catch {
    return Prisma.JsonNull;
  }
}

const DELETABLE_STATUSES = new Set(["DRAFT", "ARCHIVED"]);

// ── GET /api/admin/xsed/[id] ───────────────────────────────────────────────
export async function GET(_req: Request, ctx: RouteContext): Promise<NextResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const { id } = await ctx.params;

    const drop = await prisma.experience.findUnique({
      where: { id, ...XSED_EXPERIENCE_WHERE },
    });

    if (!drop) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ drop });
  } catch (error) {
    console.error("[admin/xsed/[id]] GET", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── PUT /api/admin/xsed/[id] ───────────────────────────────────────────────
export async function PUT(req: Request, ctx: RouteContext): Promise<NextResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const { id } = await ctx.params;

    // Fetch existing record to validate status gate and check current values
    const existing = await prisma.experience.findUnique({
      where: { id, ...XSED_EXPERIENCE_WHERE },
    });

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();

    // Status gate: activating requires the General-tab publish fields
    const incomingStatus = body.status as string | undefined;
    if (incomingStatus !== undefined && (typeof incomingStatus !== "string" || !["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"].includes(incomingStatus))) {
      return NextResponse.json({ error: "invalid_status" }, { status: 400 });
    }
    if ((incomingStatus ?? existing.status) === "ACTIVE") {
      if (existing.isReviewCopy) {
        return NextResponse.json({ error: "review_copy_requires_approval" }, { status: 422 });
      }
      const publishFields = resolveXsedPublishFields(body, existing);
      if (!canPublishXsedDrop(publishFields)) {
        return NextResponse.json(
          {
            error: "validation_failed",
            message:
              "titleInternal, tripDate, destinationCity and destinationCountry are required to activate a drop",
          },
          { status: 422 },
        );
      }
    }

    // Build update data — never overwrite type or ownerId
    const {
      titleInternal,
      heroImage,
      slug,
      tripDate,
      revealAt: revealAtRaw,
      maxSpots,
      minSpots,
      destinationCity,
      destinationCountry,
      hotels,
      activities,
      sections,
      gallery,
      itinerary,
      inclusions,
      exclusions,
      status,
    } = body;

    // Re-derive title. XSED authoring no longer has a `teaser` field —
    // titleInternal is the sole source (description stays whatever it was).
    const title =
      titleInternal !== undefined ? ((titleInternal as string | undefined) || "") : undefined;

    // Compute revealAt
    let revealAtDate: Date | null | undefined;
    if (revealAtRaw !== undefined) {
      revealAtDate = revealAtRaw ? new Date(revealAtRaw as string) : null;
    } else if (tripDate !== undefined) {
      revealAtDate = buildRevealAt(tripDate as string);
    }

    try {
      const updateData: Record<string, unknown> = {};
      if (status !== undefined) updateData.status = status;
      if (title !== undefined) updateData.title = title;
      if (heroImage !== undefined) updateData.heroImage = heroImage ?? "";
      if (destinationCity !== undefined) updateData.destinationCity = destinationCity ?? "";
      if (destinationCountry !== undefined) updateData.destinationCountry = destinationCountry ?? "";
      if (slug !== undefined) updateData.slug = (slug as string | undefined) || null;
      if (titleInternal !== undefined) updateData.titleInternal = (titleInternal as string | undefined) || null;
      if (tripDate !== undefined) updateData.tripDate = tripDate ? new Date(tripDate as string) : null;
      if (revealAtDate !== undefined) updateData.revealAt = revealAtDate;
      if (maxSpots !== undefined) updateData.maxSpots = maxSpots != null ? Number(maxSpots) : null;
      if (minSpots !== undefined) updateData.minSpots = minSpots != null ? Number(minSpots) : null;
      if (hotels !== undefined) updateData.hotels = safeJsonParse(hotels);
      if (activities !== undefined) updateData.activities = safeJsonParse(activities);
      if (sections !== undefined) updateData.sections = safeJsonParse(sections);
      if (gallery !== undefined) updateData.gallery = Array.isArray(gallery) ? (gallery as string[]) : [];
      if (itinerary !== undefined) updateData.itinerary = safeJsonParse(itinerary);
      if (inclusions !== undefined) updateData.inclusions = safeJsonParse(inclusions);
      if (exclusions !== undefined) updateData.exclusions = safeJsonParse(exclusions);

      if ((incomingStatus ?? existing.status) === "ACTIVE") {
        Object.assign(updateData, await xsedPublicationData(prisma, { ...existing, ...resolveXsedPublishFields(body, existing) },
          slug === undefined ? existing.slug : slug));
      }

      const updated = await prisma.experience.update({
        where: { id },
        data: updateData,
      });

      refreshPublicContent();
      return NextResponse.json({ drop: updated });
    } catch (dbError: unknown) {
      if (
        dbError &&
        typeof dbError === "object" &&
        "code" in dbError &&
        (dbError as { code: string }).code === "P2002"
      ) {
        return NextResponse.json({ error: "slug_conflict" }, { status: 409 });
      }
      throw dbError;
    }
  } catch (error) {
    console.error("[admin/xsed/[id]] PUT", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── DELETE /api/admin/xsed/[id] ────────────────────────────────────────────
export async function DELETE(_req: Request, ctx: RouteContext): Promise<NextResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.errorResponse;

    const { id } = await ctx.params;

    const existing = await prisma.experience.findUnique({
      where: { id, ...XSED_EXPERIENCE_WHERE },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!DELETABLE_STATUSES.has(existing.status)) {
      return NextResponse.json(
        {
          error: "deletion_not_allowed",
          message: `Cannot delete a drop with status "${existing.status}". Only DRAFT or ARCHIVED drops can be deleted.`,
        },
        { status: 422 },
      );
    }

    await prisma.experience.delete({ where: { id } });

    refreshPublicContent();
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[admin/xsed/[id]] DELETE", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
