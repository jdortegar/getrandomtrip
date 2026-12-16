/**
 * Node-only tripper attribution primitives (design "Two-file module split").
 *
 * Companion to `src/lib/tripper/attribution.ts` (Edge-safe). This file is
 * free to import Prisma and `next/headers` because it is NEVER imported from
 * `src/proxy.ts` (Edge runtime) — only from Node read sites (server
 * components, route handlers, `signIn`'s Google-create branch).
 *
 * The cookie/JWT value is a pointer, never an authority — every
 * price/referral-affecting read goes through `getTripperJourneyContext` here
 * to re-validate liveness (spec "Read-Time Liveness Re-Validation").
 */

import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  GRT_REFERRAL_CHOICE_COOKIE,
  GRT_TRIPPER_COOKIE,
  GRT_TRIPPER_FIRST_COOKIE,
  GRT_TRIPPER_LAST_SEEN_COOKIE,
  REFERRAL_CHOICE_NONE,
  getAttributionSecret,
  verifyAttribution,
} from "@/lib/tripper/attribution";
import { getTripperJourneyContext } from "@/lib/db/tripper-queries";
import type { TripperJourneyContext } from "@/types/tripper";

/**
 * Reads and verifies the `grt_tripper` cookie server-side (Node read sites
 * only — Server Components, Route Handlers). Returns `null` on any missing,
 * malformed, tampered, or expired cookie — identical treatment to "no
 * cookie" per `verifyAttribution`'s contract.
 *
 * Wrapped in React's `cache()` (risk flagged after the initial PR3 apply
 * batch): `AttributionModeBanner` (layout.tsx) and a page's own attribution
 * read (`by-type/page.tsx`, `journey/page.tsx`) each call this
 * independently within the same request — `cache()` dedupes the cookie
 * read + HMAC verify to once per request. Outside an active Next.js request
 * render (e.g. plain unit tests) it transparently falls back to calling
 * straight through every time — no memoization, but no different result.
 */
export const readAttributionSlug = cache(async (): Promise<string | null> => {
  const raw = (await cookies()).get(GRT_TRIPPER_COOKIE)?.value;
  return verifyAttribution(raw, getAttributionSecret());
});

/**
 * Reads and verifies the separate, longer-lived `grt_tripper_last_seen`
 * cookie (review finding #4) — survives the mode-toggle's "switch to
 * Randomtrip" action (which only clears `grt_tripper`), so
 * `AttributionModeBanner` can still offer "switch back to {name}" on a
 * fresh render even when there is no live pricing cookie. Never used for
 * pricing/referral decisions — UI-only.
 */
export const readLastSeenTripperSlug = cache(
  async (): Promise<string | null> => {
    const raw = (await cookies()).get(GRT_TRIPPER_LAST_SEEN_COOKIE)?.value;
    return verifyAttribution(raw, getAttributionSecret());
  },
);

/**
 * Reads and verifies the `grt_tripper_first` cookie: the first Tripper whose
 * link this browser opened (write-once, 90 days). Pointer only — liveness is
 * checked by `resolveFirstTripper`.
 */
export const readFirstTripperSlug = cache(async (): Promise<string | null> => {
  const raw = (await cookies()).get(GRT_TRIPPER_FIRST_COOKIE)?.value;
  return verifyAttribution(raw, getAttributionSecret());
});

/**
 * Reads the signup picker's explicit choice carried across Google OAuth:
 * `undefined` = no (valid) choice made, `null` = explicit "none", string =
 * a chosen Tripper slug. Unsigned or tampered values read as no choice.
 */
export async function readReferralChoice(): Promise<
  string | null | undefined
> {
  const raw = (await cookies()).get(GRT_REFERRAL_CHOICE_COOKIE)?.value;
  const value = await verifyAttribution(raw, getAttributionSecret());
  if (!value) return undefined;
  return value === REFERRAL_CHOICE_NONE ? null : value;
}

/**
 * Reads the carried choice and deletes it, so a single OAuth attempt can
 * never leak its choice into another signup on the same browser. The delete
 * is best-effort (a read-only cookie store must not break sign-in); the
 * cookie's own 15-minute TTL bounds anything left behind.
 */
export async function consumeReferralChoice(): Promise<
  string | null | undefined
> {
  const choice = await readReferralChoice();
  try {
    (await cookies()).delete(GRT_REFERRAL_CHOICE_COOKIE);
  } catch {
    // Best-effort; see above.
  }
  return choice;
}

export interface ResolvedFirstTripper {
  slug: string;
  id: string;
  name: string;
  /** `first` = the remembered first Tripper; `last-seen` = fallback to the newest live link. */
  source: "first" | "last-seen";
}

async function findLiveTripper(
  slug: string | null,
): Promise<{ slug: string; id: string; name: string } | null> {
  if (!slug) return null;
  const tripper = await prisma.user.findUnique({
    where: { tripperSlug: slug, roles: { has: "TRIPPER" } },
    select: { id: true, name: true, isActive: true },
  });
  if (!tripper || !tripper.isActive) return null;
  return { slug, id: tripper.id, name: tripper.name ?? slug };
}

/**
 * The Tripper to credit/preselect when the visitor makes no explicit choice.
 *
 * The first-Tripper cookie is write-once and the proxy has no database, so
 * it cannot know the first Tripper died (deactivated, demoted, deleted).
 * Rather than let a dead first Tripper block every later one for the cookie's
 * 90 days, the liveness check happens here (Node): a dead first Tripper falls
 * back to the newest live link (`grt_tripper_last_seen`), and `source`
 * tells the caller to heal the cookie.
 */
export async function resolveFirstTripper(): Promise<ResolvedFirstTripper | null> {
  const firstSlug = await readFirstTripperSlug();
  const first = await findLiveTripper(firstSlug);
  if (first) return { ...first, source: "first" };

  const lastSlug = await readLastSeenTripperSlug();
  if (lastSlug && lastSlug !== firstSlug) {
    const last = await findLiveTripper(lastSlug);
    if (last) return { ...last, source: "last-seen" };
  }
  return null;
}

/**
 * Signup precedence: explicit choice first (`null` = none, never falls back),
 * then the first Tripper. Returns the live referrer `User.id` or `null`.
 */
export async function resolveSignupReferrerId(
  choice: string | null | undefined,
): Promise<string | null> {
  if (choice === null) return null;
  if (typeof choice === "string") return resolveReferrerId(choice);
  return (await resolveFirstTripper())?.id ?? null;
}

/**
 * Re-validates a slug's liveness via `getTripperJourneyContext` and returns
 * the branding/pricing context only when the tripper is still `ok`
 * (active + found). `not_found`/`inactive` collapse to `null` — the caller
 * falls back to the base Randomtrip catalog, never a stale price.
 *
 * `getTripperJourneyContext` now re-throws on an unexpected DB error instead
 * of swallowing it into `{ status: "not_found" }` (review finding #7 — that
 * swallowing used to get memoized by `cache()` for the rest of the request).
 * This call site is where that error is actually handled: caught here (not
 * inside the cached function) so the failure never gets memoized, and this
 * specific caller still degrades to "no attribution" for THIS call only —
 * a fresh call later in the same request can still succeed.
 */
export async function resolveLiveAttribution(
  slug: string | null,
): Promise<TripperJourneyContext | null> {
  if (!slug) return null;
  try {
    const result = await getTripperJourneyContext(slug);
    return result.status === "ok" ? result.context : null;
  } catch (error) {
    console.error("resolveLiveAttribution: getTripperJourneyContext threw", error);
    return null;
  }
}

/**
 * Resolves a tripper slug to its `User.id`, ONLY if that tripper is still
 * ACTIVE and holds the TRIPPER role — used at registration to validate the
 * selected referrer before writing `referredByTripperId`.
 */
export async function resolveReferrerId(
  slug: string | null | undefined,
): Promise<string | null> {
  if (!slug) return null;

  const tripper = await prisma.user.findUnique({
    where: { tripperSlug: slug, roles: { has: "TRIPPER" } },
    select: { id: true, isActive: true },
  });

  if (!tripper || !tripper.isActive) return null;
  return tripper.id;
}

/**
 * Write-once, self-referral-safe stamp of `referredByTripperId` (mirrors
 * `stampSiteAccess`, `src/lib/auth/accessInviteTokens.ts:139-144`).
 * `updateMany`, not `update` — `update`'s `where` only accepts unique
 * fields, so the `referredByTripperId: null` write-once guard is illegal
 * there.
 */
export async function stampReferral(
  userId: string,
  referrerId: string | null,
): Promise<void> {
  if (!referrerId || referrerId === userId) return;

  await prisma.user.updateMany({
    where: { id: userId, referredByTripperId: null },
    data: { referredByTripperId: referrerId },
  });
}
