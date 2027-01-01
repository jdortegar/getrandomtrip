import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";

const PUBLIC_CONTENT_TAG = "public-content";
/** Backstop in seconds for edits made outside the app (scripts, SQL). */
const MAX_AGE_SECONDS = 24 * 60 * 60;
const DATE_KEY = "__publicContentDate";

/**
 * Only the running production server caches. Development always reads fresh
 * data, tests and scripts have no Next.js cache, and a build could store old
 * data because hosts restore the build cache.
 */
function hasNextCache(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

/** The Next.js cache stores JSON, which would hand dates back as strings. */
function serialize(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, key, item) {
    const original = this[key];
    return original instanceof Date
      ? { [DATE_KEY]: original.toISOString() }
      : item;
  });
}

function deserialize<Result>(json: string): Result {
  return JSON.parse(json, (_key, item) =>
    typeof item?.[DATE_KEY] === "string" ? new Date(item[DATE_KEY]) : item,
  );
}

/**
 * Random id that every refresh replaces. Reads are stored under it, so one that
 * started before a write and finished after it lands under the old id, which
 * nobody reads again. One lookup per page render.
 */
const readGeneration = cache(
  unstable_cache(async () => crypto.randomUUID(), [PUBLIC_CONTENT_TAG, "generation"], {
    revalidate: MAX_AGE_SECONDS,
    tags: [PUBLIC_CONTENT_TAG],
  }),
);

/**
 * Caches a database read that is the same for every visitor, so page views and
 * crawlers do not wake the database (Neon bills the time it is awake).
 *
 * - `key` must be unique; the arguments complete the cache key.
 * - Arguments a visitor can invent (a slug, a filter) need a check against the
 *   known values first: each new one is a query and a stored entry.
 * - Never use it for sessions, bookings, prices at checkout or live inventory.
 * - Let `read` throw on failure: errors are not cached, a fallback would be.
 * - Every write to the data it reads must call `refreshPublicContent()`.
 */
export function cachePublicRead<Args extends unknown[], Result>(
  key: string,
  read: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  return async (...args) => {
    if (!hasNextCache()) return read(...args);
    const readCached = unstable_cache(
      async (...cachedArgs: Args) => serialize(await read(...cachedArgs)),
      [PUBLIC_CONTENT_TAG, await readGeneration(), key],
      { revalidate: MAX_AGE_SECONDS, tags: [PUBLIC_CONTENT_TAG] },
    );
    return deserialize<Result>(await readCached(...args));
  };
}

/**
 * Makes the next visit read public content from the database again. Call it
 * after the write commits. It never throws: the write already succeeded.
 */
export function refreshPublicContent(): void {
  if (!hasNextCache()) return;
  try {
    revalidateTag(PUBLIC_CONTENT_TAG, { expire: 0 });
  } catch (error) {
    console.error("[public-content] could not refresh the cache", error);
  }
}
