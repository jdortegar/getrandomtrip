/**
 * Edge-safe tripper attribution primitives (design ADR-2/ADR-3/ADR-4/ADR-5).
 *
 * This module MUST stay importable from `src/proxy.ts` (Next.js Edge
 * runtime). It MUST NEVER import `node:crypto`, `@/lib/prisma`, or any
 * `next-auth`/`next/headers` server bits — only Web Crypto (`crypto.subtle`),
 * which is available in both Edge and Node. See
 * `src/lib/tripper/__tests__/attribution.purity.test.ts` for the regression
 * guard, and `src/lib/tripper/attribution-server.ts` (Node-only) for anything
 * that needs Prisma or `next/headers`.
 *
 * The signed cookie payload is a pointer, never an authority — every
 * price/referral-affecting read MUST re-validate liveness at read time via
 * `getTripperJourneyContext` (see `attribution-server.ts`), never trust this
 * value indefinitely.
 */

import { getAuthSecret, isProductionDeployment } from "@/lib/deployment";

/** Cookie name — `grt_*` namespace, matching `grt_tripper_invite` / `grt_traveler_invite` (ADR-2). */
export const GRT_TRIPPER_COOKIE = "grt_tripper";

/** Cookie TTL: 30 days, in seconds (ADR-4 — product-confirmed referral window). */
export const COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * Separate, longer-lived "last seen tripper" cookie (review finding #4).
 * `GRT_TRIPPER_COOKIE` is the LIVE pricing/attribution signal — it's cleared
 * outright by the mode-toggle's "switch to Randomtrip" action, and re-reading
 * it after that clears the banner's "switch back to {tripper}" control with
 * no way to recover it short of re-clicking the original referral link.
 *
 * This cookie is a separate, purely UI-level "who did this visitor most
 * recently arrive via" memory: written alongside `GRT_TRIPPER_COOKIE`
 * whenever a NEW referral is resolved (`proxy.ts`'s `action.kind === "set"`,
 * or `/api/attribution/mode` re-selecting "tripper" mode), but NEVER cleared
 * by the toggle-to-randomtrip action — only ever overwritten by a fresh
 * referral. It is NOT `referredByTripperId` (the permanent, write-once DB
 * field for referral credit, see `attribution-server.ts#stampReferral`) —
 * this is session/cookie-level and purely cosmetic (which "switch back to
 * X" control the banner offers), never used for pricing or credit.
 */
export const GRT_TRIPPER_LAST_SEEN_COOKIE = "grt_tripper_last_seen";

/** Last-seen cookie TTL: 90 days — deliberately longer than `COOKIE_MAX_AGE` so it outlives the live pricing cookie's own natural expiry, not just the toggle-to-randomtrip clear. */
export const LAST_SEEN_COOKIE_MAX_AGE = 90 * 24 * 60 * 60;

/**
 * "First Tripper" cookie: the first Tripper whose link this browser opened.
 * Written only when no valid one exists, never overwritten by a later link,
 * never refreshed by browsing. Independent from `grt_tripper` (the landing,
 * newest link) and `grt_tripper_last_seen` (UI memory, newest link). Used as
 * the signup referrer when the visitor makes no explicit picker choice.
 *
 * The proxy cannot tell whether that Tripper is still live (no database at
 * the edge), so a dead first Tripper is handled at the Node read sites (see
 * `attribution-server.ts#resolveFirstTripper`).
 */
export const GRT_TRIPPER_FIRST_COOKIE = "grt_tripper_first";

/** First-Tripper cookie TTL: 90 days, in seconds. */
export const FIRST_COOKIE_MAX_AGE = 90 * 24 * 60 * 60;

/**
 * Short-lived, signed carrier of the signup picker's explicit choice across
 * the Google OAuth round trip. Independent from the landing cookie. Holds a
 * Tripper slug or `REFERRAL_CHOICE_NONE`.
 */
export const GRT_REFERRAL_CHOICE_COOKIE = "grt_referral_choice";

/** Choice cookie TTL: 15 minutes, in seconds — just long enough for OAuth. */
export const REFERRAL_CHOICE_MAX_AGE = 15 * 60;

/** Payload for an explicit "none" pick. The underscore can never be a valid Tripper slug. */
export const REFERRAL_CHOICE_NONE = "_none";

/** Domain-separation label for the derived HMAC signing key (ADR-3). `v1` gives free key rotation. */
const KEY_DERIVATION_LABEL = "grt_tripper.v1";

/** Payload version tag, embedded in the signed cookie value. */
const PAYLOAD_VERSION = "v1";

function cookieOptionsWithMaxAge(maxAge: number): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

export function attributionCookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return cookieOptionsWithMaxAge(COOKIE_MAX_AGE);
}

/** Cookie options for `GRT_TRIPPER_LAST_SEEN_COOKIE` — same shape, longer `maxAge` (see `LAST_SEEN_COOKIE_MAX_AGE`). */
export function lastSeenCookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return cookieOptionsWithMaxAge(LAST_SEEN_COOKIE_MAX_AGE);
}

/** Cookie options for `GRT_TRIPPER_FIRST_COOKIE`. */
export function firstCookieOptions(): ReturnType<typeof cookieOptionsWithMaxAge> {
  return cookieOptionsWithMaxAge(FIRST_COOKIE_MAX_AGE);
}

/** Cookie options for `GRT_REFERRAL_CHOICE_COOKIE`. */
export function referralChoiceCookieOptions(): ReturnType<
  typeof cookieOptionsWithMaxAge
> {
  return cookieOptionsWithMaxAge(REFERRAL_CHOICE_MAX_AGE);
}

/** Reads the `ATTRIBUTION_ENABLED` feature flag. Off = never write/trust the cookie (base Randomtrip catalog only, never a wrong price). */
export function isAttributionEnabled(): boolean {
  return (
    process.env.ATTRIBUTION_ENABLED === "true" &&
    (isProductionDeployment() || Boolean(getAuthSecret()))
  );
}

/**
 * Reads the deployment-specific auth secret (empty when unconfigured).
 * Single shared implementation — do NOT reimplement `process.env.NEXTAUTH_SECRET
 * ?? ""` at call sites (`proxy.ts`, `attribution-server.ts`,
 * `attribution/mode/route.ts` all import this one).
 */
export function getAttributionSecret(): string {
  return getAuthSecret();
}

/**
 * Canonical tripper-slug format (PR1, previously inline-only in
 * `src/app/api/user/tripper/route.ts`): lowercase alphanumeric segments
 * joined by single dashes — no dots, no leading/trailing/double dashes.
 * Shared here (Edge-safe — a regex literal has zero Edge/Node compatibility
 * concerns) so both the write side (`/api/user/tripper`) and the proxy's
 * inbound `?tripper=` query-param reader use the exact same rule.
 */
export const TRIPPER_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Whether `slug` matches the canonical tripper-slug format (see `TRIPPER_SLUG_PATTERN`). */
export function isValidTripperSlug(slug: string): boolean {
  return TRIPPER_SLUG_PATTERN.test(slug);
}

/**
 * What the attribution cookies carry: a pointer to a Tripper, normally their
 * ID (`id_<User.id>`), so credit survives a change of public URL and never
 * moves to whoever takes the old one. A bare slug is the older format, still
 * read and still written when the ID lookup fails. The underscore keeps the
 * two apart: it is never valid in a slug.
 */
const TRIPPER_ID_PREFIX = "id_";

export function tripperIdPointer(id: string): string {
  return `${TRIPPER_ID_PREFIX}${id}`;
}

/** The Tripper ID in a cookie pointer, or `null` when it is a plain slug. */
export function tripperIdFromPointer(pointer: string): string | null {
  return pointer.startsWith(TRIPPER_ID_PREFIX)
    ? pointer.slice(TRIPPER_ID_PREFIX.length) || null
    : null;
}

// ─────────────────────────────────────────────────────────────────────────
// Signing (Web Crypto HMAC-SHA256 only — no node:crypto)
// ─────────────────────────────────────────────────────────────────────────

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function importHmacKey(rawKey: BufferSource): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/**
 * Derives the attribution signing key from `NEXTAUTH_SECRET` via a labeled
 * HMAC (ADR-3): `key = HMAC-SHA256(NEXTAUTH_SECRET, "grt_tripper.v1")`. Never
 * signs with the raw NextAuth secret directly — cryptographic domain
 * separation so an attribution-cookie oracle can never become a session-JWT
 * oracle.
 *
 * Cached per secret value: `NEXTAUTH_SECRET` is constant for the process
 * lifetime, and this runs on every `signAttribution`/`verifyAttribution` call
 * on the Edge request path — re-deriving it each time would spend two
 * `crypto.subtle` round trips per request for no reason.
 */
const derivedKeyCache = new Map<string, Promise<CryptoKey>>();

async function deriveAttributionKey(secret: string): Promise<CryptoKey> {
  let cached = derivedKeyCache.get(secret);
  if (!cached) {
    cached = (async () => {
      const encoder = new TextEncoder();
      const macKey = await importHmacKey(encoder.encode(secret));
      const derivedBytes = await crypto.subtle.sign(
        "HMAC",
        macKey,
        encoder.encode(KEY_DERIVATION_LABEL),
      );
      return importHmacKey(derivedBytes);
    })();
    derivedKeyCache.set(secret, cached);
  }
  return cached;
}

/** Constant-time-ish string comparison for signature checks. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Signs `slug` into a self-contained token: `v1.<slug>.<expEpochSec>.<sig>`.
 * Embedding `exp` in the signed payload makes TTL a server-enforced
 * invariant, not a browser courtesy (a forged/extended `Max-Age` still fails
 * verification once `exp` has passed).
 */
export async function signAttribution(
  slug: string,
  secret: string,
  ttlSec: number,
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${PAYLOAD_VERSION}.${slug}.${exp}`;
  const key = await deriveAttributionKey(secret);
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return `${payload}.${toBase64Url(sigBuffer)}`;
}

/**
 * Verifies a signed attribution token, returning the slug only if the
 * signature is valid AND `exp` has not passed. Any structural, signature, or
 * expiry failure returns `null` — callers treat that identically to "no
 * cookie" (clear).
 *
 * Parses `version` from the front and `exp`/`sig` from the back rather than
 * splitting on every `.` — nothing guarantees a tripper slug is dot-free
 * (`/api/user/tripper` only checks uniqueness, not character set), so a slug
 * like `j.doe` must not shift the fixed-position fields.
 */
export async function verifyAttribution(
  raw: string | undefined,
  secret: string,
): Promise<string | null> {
  if (!raw || !secret) return null;

  const firstDot = raw.indexOf(".");
  if (firstDot === -1) return null;
  const version = raw.slice(0, firstDot);
  if (version !== PAYLOAD_VERSION) return null;

  const rest = raw.slice(firstDot + 1);
  const lastDot = rest.lastIndexOf(".");
  if (lastDot === -1) return null;
  const sig = rest.slice(lastDot + 1);

  const beforeSig = rest.slice(0, lastDot);
  const secondLastDot = beforeSig.lastIndexOf(".");
  if (secondLastDot === -1) return null;
  const expStr = beforeSig.slice(secondLastDot + 1);
  const slug = beforeSig.slice(0, secondLastDot);

  if (!slug || !expStr || !sig) return null;

  const exp = Number(expStr);
  if (!Number.isFinite(exp)) return null;
  if (exp < Math.floor(Date.now() / 1000)) return null;

  const payload = `${version}.${slug}.${expStr}`;
  const key = await deriveAttributionKey(secret);
  const expectedSigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  const expectedSig = toBase64Url(expectedSigBuffer);

  if (!safeEqual(expectedSig, sig)) return null;

  return slug;
}

// ─────────────────────────────────────────────────────────────────────────
// Pure precedence resolver (design "Data Flow" section — table-testable)
// ─────────────────────────────────────────────────────────────────────────

export type AttributionAction =
  | { kind: "keep" }
  | { kind: "set"; slug: string }
  | { kind: "clear" };

/**
 * Pure decision function — no I/O. The landing cookie is the ONLY source of
 * the landing: the traveler's permanent referrer (a session claim) neither
 * forces nor clears it, so a signed-in traveler sees whichever Tripper's
 * link they opened last. Precedence:
 * 1. `paramSlug` present (newest link wins) -> set to param.
 * 2. otherwise, `cookieSlug` valid (already HMAC-verified by the caller,
 *    else `null`) -> keep (caller refreshes `exp`).
 * 3. otherwise -> clear.
 */
export function resolveAttribution(input: {
  paramSlug: string | null;
  cookieSlug: string | null;
}): AttributionAction {
  const { paramSlug, cookieSlug } = input;

  if (paramSlug) {
    return { kind: "set", slug: paramSlug };
  }

  if (cookieSlug) {
    return { kind: "keep" };
  }

  return { kind: "clear" };
}

/**
 * Pure: the first-Tripper cookie is written only by a link, and only when no
 * valid one exists yet (`firstSlug` is already HMAC-verified, else `null`).
 */
export function shouldWriteFirstTripper(input: {
  paramSlug: string | null;
  firstSlug: string | null;
}): boolean {
  return Boolean(input.paramSlug) && !input.firstSlug;
}
