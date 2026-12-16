import { parseNonproductionOrigin } from "../../config/deployment.cjs";

/** Edge-safe runtime policy. NODE_ENV describes the build, not the deploy. */
export function isProductionDeployment(): boolean {
  return process.env.RT_DEPLOY_ENV === "production";
}

/** Explicit develop/preview runtime; unset or unknown values are neither. */
export function isNonproductionDeployment(): boolean {
  return process.env.RT_DEPLOY_ENV === "nonproduction";
}

export function getBlobStoreName(name: string): string {
  // Develop and previews intentionally share one database and one media scope.
  return isProductionDeployment() ? name : `nonproduction-${name}`;
}

/** User media lives in one store shared by every environment. */
export function getSharedMediaStoreName(name: string): string {
  return name;
}

/** Pre-unification non-production media store; read/delete fallback only. */
export function getLegacyMediaStoreName(name: string): string | null {
  return isProductionDeployment() ? null : `nonproduction-${name}`;
}

export const DEV_UPLOAD_PREFIX = "dev-";

/** Marks non-production uploads in the shared store so they can be purged. */
export function withEnvironmentUploadPrefix(filename: string): string {
  if (isProductionDeployment() || filename.startsWith(DEV_UPLOAD_PREFIX)) {
    return filename;
  }
  return `${DEV_UPLOAD_PREFIX}${filename}`;
}

export function getAuthSecret(): string {
  return isProductionDeployment()
    ? (process.env.NEXTAUTH_SECRET ?? "")
    : (process.env.RT_NONPRODUCTION_AUTH_SECRET ?? "");
}

/** The build supplies this public value; never infer identity from request Host. */
export function getNonproductionOrigin(): string | null {
  return parseNonproductionOrigin(
    process.env.NEXT_PUBLIC_RT_PUBLIC_ORIGIN,
    process.env.NEXT_PUBLIC_RT_SITE_NAME,
  );
}

/**
 * Tripper discovery UI is hidden in production until there are enough
 * trippers. Fails closed: only an explicit nonproduction build shows it.
 * The landing banner and the signup referrer picker are not discovery: they
 * belong to attribution and show everywhere.
 */
export function showTripperDiscovery(): boolean {
  return process.env.NEXT_PUBLIC_RT_DEPLOY_ENV === "nonproduction";
}

/** Trusted runtime origin for links carrying environment-specific state. */
export function getApplicationOrigin(): string {
  if (isProductionDeployment()) return "https://getrandomtrip.com";
  const origin = getNonproductionOrigin();
  if (!origin)
    throw new Error("A trusted nonproduction public origin is required");
  return origin;
}
