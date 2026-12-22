import { NextResponse } from "next/server";
import { isProductionDeployment } from "@/lib/deployment";
import { pointerForSlug } from "@/lib/tripper/attribution-server";
import { isTrustedOrigin } from "../trustedOrigin";
import {
  COOKIE_MAX_AGE,
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  LAST_SEEN_COOKIE_MAX_AGE,
  attributionCookieOptions,
  getAttributionSecret,
  lastSeenCookieOptions,
  signAttribution,
} from "@/lib/tripper/attribution";

export const dynamic = "force-dynamic";

type ModeRequestBody = {
  mode?: unknown;
  slug?: unknown;
};

/**
 * POST { mode: "tripper" | "randomtrip", slug?: string } — design ADR-9
 * (`AttributionModeBanner` toggle, Phase 3). Rewrites/clears the
 * `grt_tripper` cookie ONLY — this route MUST NEVER touch
 * `referredByTripperId` (that field is write-once at registration, see
 * `attribution-server.ts#stampReferral`). Its only database access is the
 * read-only slug -> Tripper ID lookup in `pointerForSlug`.
 *
 * `mode: "randomtrip"` clears the LIVE cookie unconditionally (base catalog)
 * — it deliberately leaves `GRT_TRIPPER_LAST_SEEN_COOKIE` untouched (review
 * finding #4): that longer-lived cookie is what lets the banner still offer
 * "switch back to {name}" on a later request, even after this clears the
 * live pricing cookie entirely.
 * `mode: "tripper"` requires `slug` in the body (the caller already knows
 * it — e.g. the banner keeps the underlying slug client-side even while
 * displaying randomtrip mode) and (re-)signs a fresh cookie for it, refreshing
 * the last-seen cookie's TTL for the same slug too. No liveness
 * re-validation happens here, matching the proxy's "cookie is a pointer,
 * never an authority" contract — liveness is re-checked at Node read sites,
 * not at write time.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as ModeRequestBody;
  const { mode, slug } = body;

  if (mode !== "tripper" && mode !== "randomtrip") {
    return NextResponse.json({ error: "INVALID_MODE" }, { status: 400 });
  }

  if (mode === "randomtrip") {
    const response = NextResponse.json({ ok: true, mode });
    response.cookies.delete(GRT_TRIPPER_COOKIE);
    return response;
  }

  if (typeof slug !== "string" || !slug.trim()) {
    return NextResponse.json({ error: "MISSING_SLUG" }, { status: 400 });
  }

  const secret = getAttributionSecret();
  if (!isProductionDeployment() && !secret) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const pointer = await pointerForSlug(slug);
  const signed = await signAttribution(pointer, secret, COOKIE_MAX_AGE);
  const lastSeenSigned = await signAttribution(
    pointer,
    secret,
    LAST_SEEN_COOKIE_MAX_AGE,
  );

  const response = NextResponse.json({ ok: true, mode });
  response.cookies.set(GRT_TRIPPER_COOKIE, signed, attributionCookieOptions());
  response.cookies.set(
    GRT_TRIPPER_LAST_SEEN_COOKIE,
    lastSeenSigned,
    lastSeenCookieOptions(),
  );
  return response;
}
