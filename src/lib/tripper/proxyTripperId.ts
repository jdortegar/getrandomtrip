/**
 * Slug -> Tripper ID for the proxy, which has no database access, through
 * `/api/attribution/tripper-id`. Edge-safe. Answers are kept for 30 seconds
 * per instance. Any failure returns `null`, and the caller stores the slug.
 */
export type TripperIdLookup = (
  slug: string,
  origin: string,
) => Promise<string | null>;

const TTL_MS = 30_000;
const TIMEOUT_MS = 1_500;
const MAX_ENTRIES = 500;

const cache = new Map<string, { expires: number; id: string | null }>();

/** Test hook: forget the cached answers. */
export function resetTripperIdCache(): void {
  cache.clear();
}

export const lookupTripperId: TripperIdLookup = async (slug, origin) => {
  const hit = cache.get(slug);
  if (hit && hit.expires > Date.now()) return hit.id;
  try {
    const url = new URL("/api/attribution/tripper-id", origin);
    url.searchParams.set("slug", slug);
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { id?: unknown };
    const id = typeof body.id === "string" ? body.id : null;
    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(slug, { expires: Date.now() + TTL_MS, id });
    return id;
  } catch {
    return null;
  }
};
