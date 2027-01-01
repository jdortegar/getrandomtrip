import { refreshPublicContent } from "@/lib/cache/publicContent";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import {
  buildUserRoleUpdate,
  parseUserRolesPayload,
} from "@/lib/auth/prismaUserRoles";
import { withDocumentCascadeCleanup } from "@/lib/db/withDocumentCascadeCleanup";
import { prisma } from "@/lib/prisma";
import { generateUniqueTripperSlug } from "@/lib/db/tripper-queries";
import { announcePreparedProfile } from "@/lib/tripper-profile/publication.server";
import {
  TRIPPER_SLUG_ISSUE_STATUS,
  findTripperSlugIssue,
  isUniqueConflict,
} from "@/lib/tripper/slug.server";
import { checkDirectUpgrade } from "@/lib/tripper/proposals.server";
import {
  commissionPercentToFraction,
  isValidCommissionPercent,
} from "@/lib/tripper/commission";
import { parseTripperPriceOverridesPayload } from "@/lib/pricing/tripper-price-overrides";
import type { Prisma, UserRole } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
    }

    const caller = await prisma.user.findUnique({
      select: { id: true, roles: true },
      where: { id: session.user.id },
    });

    if (!caller || !hasRoleAccess(caller, "admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers });
    }

    const params = await props.params;
    if (params.id === caller.id) {
      return NextResponse.json(
        { error: "Cannot delete your own account" },
        { status: 400, headers },
      );
    }

    const target = await prisma.user.findUnique({
      select: { id: true, roles: true },
      where: { id: params.id },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404, headers });
    }

    if (target.roles.includes("ADMIN")) {
      const adminCount = await prisma.user.count({
        where: { roles: { has: "ADMIN" } },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot delete the last admin" },
          { status: 400, headers },
        );
      }
    }

    await withDocumentCascadeCleanup(
      prisma,
      { kind: "account", ownerId: target.id },
      (tx) => tx.user.delete({ where: { id: target.id } }),
    );

    refreshPublicContent();
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const conflict = error instanceof Error && error.message === "DOCUMENT_LOCK_SCOPE_MISMATCH";
    return NextResponse.json(
      { error: conflict ? "account_conflict" : "delete_unavailable" },
      { status: conflict ? 409 : 503, headers },
    );
  }
}

const VALID_ROLES = ["TRAVELER", "TRIPPER", "ADMIN"] as const;
type AdminRoleToken = (typeof VALID_ROLES)[number];

function isValidRoleToken(value: unknown): value is AdminRoleToken {
  return value === "TRAVELER" || value === "TRIPPER" || value === "ADMIN";
}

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
      role?: unknown;
      roles?: unknown;
      commission?: unknown;
      referralCommission?: unknown;
      priceOverrides?: unknown;
      tripperSlug?: unknown;
    };
    let nextRoles: UserRole[] | null = parseUserRolesPayload(body.roles);
    if (!nextRoles && isValidRoleToken(body.role)) {
      nextRoles = [body.role];
    }

    if (!nextRoles) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    if (!nextRoles.includes("TRAVELER")) {
      return NextResponse.json({ error: "Invalid roles" }, { status: 400 });
    }

    // Commission is admin-owned and optional on this PATCH; when present it
    // MUST validate before anything is written so an invalid commission
    // rejects the whole request (roles included) — no partial save.
    const hasCommission =
      body.commission !== undefined && body.commission !== null;
    if (hasCommission && !isValidCommissionPercent(body.commission)) {
      return NextResponse.json(
        { error: "Invalid commission" },
        { status: 400 },
      );
    }

    // Referral commission (what this Tripper earns as a referrer) follows the
    // same rules: admin-only, whole percent 0-100, validated before any write.
    const hasReferralCommission =
      body.referralCommission !== undefined && body.referralCommission !== null;
    if (
      hasReferralCommission &&
      !isValidCommissionPercent(body.referralCommission)
    ) {
      return NextResponse.json(
        { error: "Invalid referral commission" },
        { status: 400 },
      );
    }

    // Price overrides are also admin-owned and optional; validate the ENTIRE
    // grid before anything is written (ADR-4) — a single bad cell rejects
    // the whole request, nothing partial. Only meaningful for a TRIPPER
    // target: reject outright if the resulting roles don't include TRIPPER.
    const hasPriceOverrides = body.priceOverrides !== undefined;
    if (hasPriceOverrides && !nextRoles.includes("TRIPPER")) {
      return NextResponse.json(
        { error: "priceOverrides requires the TRIPPER role" },
        { status: 400 },
      );
    }
    const parsedOverrides = hasPriceOverrides
      ? parseTripperPriceOverridesPayload(body.priceOverrides)
      : null;
    if (parsedOverrides && !parsedOverrides.ok) {
      return NextResponse.json(
        { error: `Invalid priceOverrides: ${parsedOverrides.error}` },
        { status: 400 },
      );
    }

    // Prevent admins from demoting themselves
    if (params.id === caller.id && !nextRoles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Cannot change your own role" },
        { status: 400 },
      );
    }

    const { roles } = buildUserRoleUpdate(nextRoles);

    // Public URL: admins can set it for any user (a preset for someone not yet
    // a Tripper is inert). Blank clears a preset, but a Tripper always has one.
    let tripperSlug: string | null | undefined;
    if (body.tripperSlug !== undefined) {
      if (body.tripperSlug === null || body.tripperSlug === "") {
        if (roles.includes("TRIPPER")) {
          return NextResponse.json(
            { error: "tripper_slug_required" },
            { status: 400 },
          );
        }
        tripperSlug = null;
      } else {
        const issue = await findTripperSlugIssue(body.tripperSlug, params.id);
        if (issue) {
          return NextResponse.json(
            { error: issue },
            { status: TRIPPER_SLUG_ISSUE_STATUS[issue] },
          );
        }
        tripperSlug = body.tripperSlug as string;
      }
    }

    let isNewTripper = false;
    if (roles.includes("TRIPPER")) {
      const target = await prisma.user.findUnique({
        select: { name: true, roles: true, tripperSlug: true },
        where: { id: params.id },
      });

      if (!target) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      isNewTripper = !target.roles.includes("TRIPPER");

      // Only the user's referrer starts the upgrade: with an active referring
      // Tripper, a direct upgrade needs an approved proposal. Editing or
      // demoting an existing Tripper never reaches this check.
      if (isNewTripper) {
        const upgrade = await checkDirectUpgrade(params.id);
        if (!upgrade.allowed) {
          return NextResponse.json({ error: upgrade.reason }, { status: 409 });
        }
      }

      if (!target.tripperSlug && !tripperSlug) {
        tripperSlug = await generateUniqueTripperSlug(target.name, params.id);
      }
    }

    const updated = await prisma.user.update({
      data: {
        roles: { set: roles },
        ...(tripperSlug !== undefined ? { tripperSlug } : {}),
        ...(isNewTripper ? { tripperSince: new Date() } : {}),
        ...(hasCommission
          ? {
              commission: commissionPercentToFraction(
                body.commission as number,
              ),
            }
          : {}),
        ...(hasReferralCommission
          ? {
              referralCommission: commissionPercentToFraction(
                body.referralCommission as number,
              ),
            }
          : {}),
        ...(parsedOverrides?.ok
          ? {
              tripperPriceOverrides:
                parsedOverrides.value as Prisma.InputJsonValue,
            }
          : {}),
      },
      select: {
        id: true,
        roles: true,
        tripperSlug: true,
        commission: true,
        referralCommission: true,
        tripperPriceOverrides: true,
      },
      where: { id: params.id },
    });

    refreshPublicContent();
    if (isNewTripper) await announcePreparedProfile(params.id);

    return NextResponse.json({ user: updated });
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: "tripper_slug_taken" }, { status: 409 });
    }
    console.error("[admin/users/[id]] PATCH", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
