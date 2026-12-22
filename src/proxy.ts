import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handleI18n } from "@/lib/i18n/middleware";
import { maintenanceResponse } from "@/lib/maintenance/proxyGate";
import { pathForLocale, pathWithoutLocale } from "@/lib/i18n/pathForLocale";
import { DEFAULT_LOCALE, hasLocale } from "@/lib/i18n/config";
import {
  COOKIE_MAX_AGE,
  FIRST_COOKIE_MAX_AGE,
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  LAST_SEEN_COOKIE_MAX_AGE,
  attributionCookieOptions,
  firstCookieOptions,
  getAttributionSecret,
  isAttributionEnabled,
  isValidTripperSlug,
  lastSeenCookieOptions,
  resolveAttribution,
  shouldWriteFirstTripper,
  signAttribution,
  tripperIdFromPointer,
  tripperIdPointer,
  verifyAttribution,
} from "@/lib/tripper/attribution";
import { lookupTripperId, type TripperIdLookup } from "@/lib/tripper/proxyTripperId";

// Variantes -> canónico (solo para path sin locale o con locale)
const CANON_MAP = new Map([
  ["families", "family"],
  ["familia", "family"],
]);

function applyCanonRedirect(req: NextRequest): NextResponse | null {
  const pathname = pathWithoutLocale(req.nextUrl.pathname);
  if (!pathname.startsWith("/experiences/by-type/")) return null;

  const url = req.nextUrl.clone();
  const { search, hash } = url;
  const parts = pathname.split("/").filter(Boolean);
  // pathname can be /experiences/by-type/X or /en/experiences/by-type/X - pathWithoutLocale gives /experiences/by-type/X
  const typeIndex = parts.indexOf("by-type") + 1;
  const type = parts[typeIndex];
  if (!type) return null;

  const target = CANON_MAP.get(type);
  if (!target || target === type) return null;

  parts[typeIndex] = target;
  const newPath = "/" + parts.join("/");
  // Keep English prefixed and send Spanish directly to its unprefixed URL.
  const first = req.nextUrl.pathname.split("/").filter(Boolean)[0];
  url.pathname = pathForLocale(
    hasLocale(first) ? first : DEFAULT_LOCALE,
    newPath,
  );
  url.search = search;
  url.hash = hash;
  return NextResponse.redirect(url, 308);
}

/**
 * Extracts an inbound tripper slug from `?tripper=slug` on any route, or
 * from the `/trippers/[slug]` path (spec "Anonymous Pricing-Session
 * Cookie" — both scenarios set the cookie identically).
 *
 * The query-param form is validated against `isValidTripperSlug()` before
 * being trusted: `?tripper=` is ALSO used, pre-existing and unrelated, by
 * `/blog?tripperId=...&tripper=<display name>` links (see
 * `trippers/[tripper]/page.tsx` and `BlogPostClient.tsx`) to carry a
 * human-readable display name, not a slug. Without this check, clicking one
 * of those blog links would silently overwrite a visitor's real referral
 * cookie with a garbage display-name string. The `/trippers/[slug]` path
 * segment is trusted unconditionally — that route structurally can't
 * collide with the blog-link case.
 */
export function extractParamSlug(req: NextRequest): string | null {
  const queryParam = req.nextUrl.searchParams.get("tripper");
  if (queryParam && isValidTripperSlug(queryParam)) return queryParam;

  const pathname = pathWithoutLocale(req.nextUrl.pathname);
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "trippers" && parts[1]) return parts[1];

  return null;
}

/**
 * Applies the `grt_tripper` cookie decision (design "Layer split") to the
 * outgoing response. Edge-only: the inbound param/path slug and the existing
 * (already-verified) cookie feed the pure `resolveAttribution()` resolver —
 * never a DB call, never a liveness check (that happens at Node read sites
 * via `attribution-server.ts`). Cookies store the Tripper's ID, so a later
 * URL change keeps the credit: `lookup` asks an internal API for it when a
 * link is opened, and once to upgrade an older cookie that still holds a
 * slug. If it can't be resolved, the slug is stored. The session is deliberately NOT consulted:
 * the cookie is the only source of the landing, so the traveler's permanent
 * referrer can neither force nor clear it.
 *
 * Same-request visibility: `res.cookies.set` also writes Next's internal
 * `x-middleware-set-cookie` header, which the app router merges into
 * `cookies()` for the render of THIS request (see Next's
 * `mergeMiddlewareCookies`). So a Server Component reading
 * `readAttributionSlug()` sees the landing on the very request that carries
 * the link, signed in or not.
 * Gated under `ATTRIBUTION_ENABLED` — off means this is a complete no-op.
 */
export async function applyAttribution(
  req: NextRequest,
  res: NextResponse,
  lookup: TripperIdLookup = lookupTripperId,
): Promise<void> {
  if (!isAttributionEnabled()) return;

  const secret = getAttributionSecret();
  const paramSlug = extractParamSlug(req);
  const rawCookie = req.cookies.get(GRT_TRIPPER_COOKIE)?.value;
  const cookieSlug = await verifyAttribution(rawCookie, secret);

  const action = resolveAttribution({ paramSlug, cookieSlug });
  const current = action.kind === "set" ? action.slug : cookieSlug;
  let pointer = current;
  if (secret && current && (paramSlug || !tripperIdFromPointer(current))) {
    const id = await lookup(current, req.nextUrl.origin);
    if (id) pointer = tripperIdPointer(id);
  }

  // The first Tripper is remembered once: written only by a link, only when
  // no valid first cookie exists, and never refreshed by browsing.
  if (paramSlug && pointer) {
    const firstSlug = await verifyAttribution(
      req.cookies.get(GRT_TRIPPER_FIRST_COOKIE)?.value,
      secret,
    );
    if (shouldWriteFirstTripper({ paramSlug, firstSlug })) {
      const firstSigned = await signAttribution(
        pointer,
        secret,
        FIRST_COOKIE_MAX_AGE,
      );
      res.cookies.set(
        GRT_TRIPPER_FIRST_COOKIE,
        firstSigned,
        firstCookieOptions(),
      );
    }
  }

  if (action.kind === "clear") {
    res.cookies.delete(GRT_TRIPPER_COOKIE);
    return;
  }

  // "set" -> the newly-opened link; "keep" -> re-sign the same Tripper to
  // refresh its `exp` (design: "caller refreshes exp").
  if (!pointer) return;

  const signed = await signAttribution(pointer, secret, COOKIE_MAX_AGE);
  res.cookies.set(GRT_TRIPPER_COOKIE, signed, attributionCookieOptions());

  // Only a genuinely NEW referral (`"set"`, not `"keep"`'s exp refresh)
  // overwrites the longer-lived "last seen tripper" signal (review finding
  // #4) — this is what lets the banner still offer "switch back to X" after
  // the visitor later toggles to Randomtrip mode and the live cookie above
  // gets cleared.
  if (action.kind === "set") {
    const lastSeenSigned = await signAttribution(
      pointer,
      secret,
      LAST_SEEN_COOKIE_MAX_AGE,
    );
    res.cookies.set(
      GRT_TRIPPER_LAST_SEEN_COOKIE,
      lastSeenSigned,
      lastSeenCookieOptions(),
    );
  }
}

export async function proxy(req: NextRequest) {
  // Maintenance mode answers before anything else: no page runs while it's on.
  const maintenance = await maintenanceResponse(req);
  if (maintenance) return maintenance;

  // Locale continuations/rewrites also return a response, so aliases go first.
  const res = applyCanonRedirect(req) ?? handleI18n(req) ?? NextResponse.next();

  await applyAttribution(req, res);

  return res;
}

export const config = {
  matcher: ["/((?!_next|api|favicon\\.png|.*\\..*).*)"],
};
