import { NextResponse } from "next/server";
import {
  GRT_REFERRAL_CHOICE_COOKIE,
  REFERRAL_CHOICE_MAX_AGE,
  REFERRAL_CHOICE_NONE,
  getAttributionSecret,
  isValidTripperSlug,
  referralChoiceCookieOptions,
  signAttribution,
} from "@/lib/tripper/attribution";
import { isProductionDeployment } from "@/lib/deployment";
import { isTrustedOrigin } from "../trustedOrigin";

export const dynamic = "force-dynamic";

/**
 * POST { choice: string | null } — carries the signup picker's explicit
 * choice across the Google OAuth round trip (a slug, or `null` for "None").
 *
 * Writes ONLY `grt_referral_choice` (short-lived, signed, httpOnly). It never
 * touches the landing (`grt_tripper`), the last-seen or the first-Tripper
 * cookies: the landing is independent of who refers the traveler. The choice
 * is read and deleted by the Google new-account branch of `signIn`; no
 * Prisma import exists here on purpose — liveness is checked there.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    choice?: unknown;
  };
  const { choice } = body;

  const payload =
    choice === null
      ? REFERRAL_CHOICE_NONE
      : typeof choice === "string" && isValidTripperSlug(choice)
        ? choice
        : undefined;
  if (payload === undefined) {
    return NextResponse.json({ error: "INVALID_CHOICE" }, { status: 400 });
  }

  const secret = getAttributionSecret();
  if (!isProductionDeployment() && !secret) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const signed = await signAttribution(
    payload,
    secret,
    REFERRAL_CHOICE_MAX_AGE,
  );
  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    GRT_REFERRAL_CHOICE_COOKIE,
    signed,
    referralChoiceCookieOptions(),
  );
  return response;
}

/** DELETE — drops a pending choice (e.g. the visitor switched to sign-in). */
export async function DELETE(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(GRT_REFERRAL_CHOICE_COOKIE);
  return response;
}
