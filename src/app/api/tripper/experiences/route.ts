import { refreshPublicContent } from "@/lib/cache/publicContent";
import { hasValidExperienceClassificationShape, isValidSharedExperienceClassification } from "@/lib/experiences/xsedExperience";
// ============================================================================
// GET  /api/tripper/experiences - List tripper's own experiences
// POST /api/tripper/experiences - Create a new experience (DRAFT)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { getAppRoles, hasRoleAccess } from "@/lib/auth/roleAccess";
import { getTripperExperiences } from "@/lib/db/tripper-queries";
import { prisma } from "@/lib/prisma";
import { getRandomtripUserId } from "@/lib/randomtrip-user";
import type { ExperienceFormDraft } from "@/types/tripper";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });

    if (!user || !hasRoleAccess(user, "tripper")) {
      return NextResponse.json(
        { error: "Forbidden - Tripper access only" },
        { status: 403 },
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, Number(searchParams.get("limit")) || DEFAULT_LIMIT),
    );

    const { experiences, total } = await getTripperExperiences(
      user.id,
      { page, limit },
      {
        status: searchParams.get("status") ?? undefined,
        level: searchParams.get("level") ?? undefined,
        type: searchParams.get("type") ?? undefined,
        search: searchParams.get("search") ?? undefined,
      },
    );

    return NextResponse.json({ experiences, total, page, limit });
  } catch (error) {
    console.error("Error fetching tripper experiences:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });
    if (!user || !hasRoleAccess(user, "tripper")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as ExperienceFormDraft;
    if (!hasValidExperienceClassificationShape(body)) {
      return NextResponse.json({ error: "invalid_classification" }, { status: 400 });
    }

    if (!isValidSharedExperienceClassification(body)) {
      return NextResponse.json({ error: "incomplete", missing: ["type"] }, { status: 422 });
    }

    // source is server-derived from the caller's role only — never trusted
    // from the request body (ExperienceFormDraft has no `source` field).
    const isAdmin = getAppRoles(user).includes("admin");
    // RANDOMTRIP rows are owned by the Randomtrip pseudo-user, not whichever
    // admin clicked create — createdById keeps the real creator for audit.
    const ownerId = isAdmin ? await getRandomtripUserId() : user.id;

    const experience = await prisma.experience.create({
      data: {
        ownerId,
        createdById: user.id,
        status: "DRAFT",
        source: isAdmin ? "RANDOMTRIP" : "TRIPPER",
        type: Array.isArray(body.type) ? body.type : [body.type].filter(Boolean),
        level: body.level || null,
        excuseKey: Array.isArray(body.excuseKey) ? body.excuseKey : [],
        minNights: body.minNights,
        maxNights: body.maxNights,
        minPax: body.minPax,
        maxPax: body.maxPax,
        title: body.title,
        teaser: body.teaser,
        description: body.description,
        heroImage: body.heroImage || "",
        tags: body.tags,
        destinationCountry: body.destinationCountry,
        destinationCity: body.destinationCity,
        hotels: body.accommodations as unknown as object[],
        activities: body.activities as unknown as object[],
        itinerary: body.itinerary as unknown as object[],
        inclusions: body.inclusions as unknown as object[],
        exclusions: body.exclusions as unknown as object[],
        accommodationType: body.accommodationType,
        transport: body.transport,
        climate: body.climate,
        maxTravelTime: body.maxTravelTime,
        departPref: body.departPref,
        arrivePref: body.arrivePref,
        season: Array.isArray(body.season) ? body.season : [],
        tripperNote: body.tripperNote || null,
      },
      select: { id: true },
    });

    refreshPublicContent();
    return NextResponse.json({ id: experience.id }, { status: 201 });
  } catch (error) {
    console.error("[tripper/experiences] POST", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
