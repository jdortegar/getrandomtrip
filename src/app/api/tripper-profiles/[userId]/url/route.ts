import { refreshPublicContent } from "@/lib/cache/publicContent";
import { NextRequest, NextResponse } from "next/server";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { prisma } from "@/lib/prisma";
import { authorizeProfileAccess } from "@/lib/tripper-profile/access.server";
import {
  TRIPPER_SLUG_ISSUE_STATUS,
  findTripperSlugIssue,
  isUniqueConflict,
  type TripperSlugIssue,
} from "@/lib/tripper/slug.server";

export const dynamic = "force-dynamic";

function refuse(issue: TripperSlugIssue) {
  return NextResponse.json({ error: issue }, { status: TRIPPER_SLUG_ISSUE_STATUS[issue] });
}

/** Changes the public URL. It is not part of the reviewed profile, so it applies at once. */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const { userId } = await params;
    const access = await authorizeProfileAccess(userId);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null);
    const slug: unknown = body?.slug;
    if (typeof slug !== "string" || slug.length > TRIPPER_PROFILE_TEXT_LIMITS.slug) {
      return refuse("tripper_slug_invalid");
    }
    const issue = await findTripperSlugIssue(slug, userId);
    if (issue) return refuse(issue);

    await prisma.user.update({ data: { tripperSlug: slug }, where: { id: userId } });
    refreshPublicContent();
    return NextResponse.json({ slug });
  } catch (error) {
    if (isUniqueConflict(error)) return refuse("tripper_slug_taken");
    console.error("[tripper-profiles/url] PUT", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
