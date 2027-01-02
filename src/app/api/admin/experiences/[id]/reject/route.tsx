// ============================================================================
// POST /api/admin/experiences/[id]/reject
// Transitions a PENDING_REVIEW experience back to DRAFT, saves reviewNote.
// Auth: admin role only
// ============================================================================

import { refreshPublicContent } from "@/lib/cache/publicContent";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/helpers/sendMail";
import ExperienceRejected, { subjects as rejectedSubjects } from "@/emails/ExperienceRejected";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const caller = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });

    if (!caller || !hasRoleAccess(caller, "admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }


    const experience = await (prisma.experience.findUnique as any)({
      where: { id: params.id },
      select: { id: true, status: true },
    }) as { id: string; status: string } | null;

    if (!experience) {
      return NextResponse.json(
        { error: "Experience not found" },
        { status: 404 },
      );
    }

    if (experience.status !== "PENDING_REVIEW") {
      return NextResponse.json(
        {
          error: "invalid_state",
          message: "Experience must be in PENDING_REVIEW status to reject",
        },
        { status: 409 },
      );
    }

    const body = await request.json() as { reviewNote?: unknown };
    const reviewNote =
      typeof body.reviewNote === "string" ? body.reviewNote.trim() : "";

    if (!reviewNote) {
      return NextResponse.json(
        { error: "note_required", message: "reviewNote is required and must be non-empty" },
        { status: 422 },
      );
    }


    const updated = await (prisma.experience.update as any)({
      where: { id: params.id },
      data: {
        status: "DRAFT",
        isActive: false,
        reviewNote,
      },
    });

    // Fire-and-forget: send rejection notification email to the experience owner.
    // This side effect MUST NOT affect the HTTP response — failures are swallowed.
    const ownerId = (updated as { ownerId?: string }).ownerId;
    if (ownerId) {
      void (async () => {
        try {
          const owner = await prisma.user.findUnique({
            where: { id: ownerId },
            select: { email: true, name: true, locale: true },
          });
          if (owner?.email) {
            const locale = owner.locale === "en" ? "en" : "es";
            await sendMail({
              to: owner.email,
              subject: rejectedSubjects[locale],
              content: {
                react: (
                  <ExperienceRejected
                    experienceId={params.id}
                    tripper={owner.name ?? ""}
                    experienceTitle={(updated as { title?: string }).title ?? ""}
                    reviewNote={reviewNote}
                    locale={locale}
                  />
                ),
              },
            });
          }
        } catch (err) {
          console.error("[notifications] reject sendMail failed:", err);
        }
      })();

      void (async () => {
        try {
          const owner = await prisma.user.findUnique({
            where: { id: ownerId },
            select: { locale: true },
          });
          const notifLocale = owner?.locale === "en" ? "en" : "es";
          const notifCopy = notifLocale === "en"
            ? { title: "Your experience needs revisions.", body: reviewNote ? `Reviewer note: ${reviewNote}` : undefined }
            : { title: "Tu experiencia necesita revisiones.", body: reviewNote ? `Nota del revisor: ${reviewNote}` : undefined };
          await prisma.notification.create({
            data: {
              userId: ownerId,
              type: "EXPERIENCE_REJECTED",
              audience: "TRIPPER",
              isRead: false,
              title: notifCopy.title,
              body: notifCopy.body ?? null,
              metadata: { experienceId: (updated as { id: string }).id },
            },
          });
        } catch (err) {
          console.error("[notification] reject emit failed:", err);
        }
      })();
    }

    refreshPublicContent();
    return NextResponse.json({ experience: updated });
  } catch (error) {
    console.error("[admin/experiences/reject] POST", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
