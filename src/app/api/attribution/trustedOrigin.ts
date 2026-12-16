import {
  getNonproductionOrigin,
  isProductionDeployment,
} from "@/lib/deployment";

function resolveExpectedOrigin(): string | null {
  if (!isProductionDeployment()) return getNonproductionOrigin();
  const configured = process.env.NEXTAUTH_URL;
  if (!configured) return null;
  try {
    return new URL(configured).origin;
  } catch {
    return null;
  }
}

/**
 * Minimal origin/CSRF guard shared by the attribution routes that set a
 * cookie for whoever calls them with no auth check (`mode`, `signup-choice`):
 * without it, any third-party page could POST here with
 * `credentials: "include"` (a CORS "simple" request, no preflight) and
 * silently steer a visitor's eventual signup to an attacker-chosen tripper.
 * Falls back to `Referer` when `Origin` is absent (some same-origin requests
 * omit it), and rejects outright when neither is present/resolvable or the
 * expected origin isn't configured — a missing signal is never "trusted by
 * default" for a state-changing request with no other protection.
 */
export function isTrustedOrigin(request: Request): boolean {
  const expectedOrigin = resolveExpectedOrigin();
  if (!expectedOrigin) return false;

  const candidate =
    request.headers.get("origin") ?? request.headers.get("referer");
  if (!candidate) return false;

  try {
    return new URL(candidate).origin === expectedOrigin;
  } catch {
    return false;
  }
}
