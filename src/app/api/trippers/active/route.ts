import { NextResponse } from "next/server";
import { getActiveTripperSlugsAndNames } from "@/lib/db/tripper-queries";
import {
  readFirstTripperPointer,
  resolveFirstTripper,
} from "@/lib/tripper/attribution-server";
import {
  FIRST_COOKIE_MAX_AGE,
  GRT_TRIPPER_FIRST_COOKIE,
  firstCookieOptions,
  getAttributionSecret,
  signAttribution,
  tripperIdPointer,
} from "@/lib/tripper/attribution";

export const dynamic = "force-dynamic";

/**
 * GET -> { trippers: [{slug, name}], current: slug | null }
 *
 * `current` is the signup picker's preselection: the FIRST Tripper whose
 * link this browser opened (httpOnly `grt_tripper_first`, which the register
 * modal can't read), never the landing. It is resolved against the database,
 * so it is always live; if it is live but absent from the list it is added to
 * the options so the preselection can never point at a missing option. If it
 * cannot be resolved, `current` is null (no preselection).
 *
 * Self-healing: the proxy writes the first cookie once and has no database,
 * so a dead first Tripper would otherwise stick for 90 days. When
 * `resolveFirstTripper` had to fall back to the newest live link, the first
 * cookie is rewritten to it; when nobody is live, the dead cookie is dropped
 * so the next link becomes the first.
 */
export async function GET() {
  const [trippers, first, storedFirstPointer] = await Promise.all([
    getActiveTripperSlugsAndNames(),
    resolveFirstTripper(),
    readFirstTripperPointer(),
  ]);

  const list = trippers.map((tripper) => ({
    slug: tripper.tripperSlug,
    name: tripper.name,
  }));

  if (first && !list.some((tripper) => tripper.slug === first.slug)) {
    list.push({ slug: first.slug, name: first.name });
  }

  const response = NextResponse.json({
    trippers: list,
    current: first?.slug ?? null,
  });

  if (first?.source === "last-seen") {
    const signed = await signAttribution(
      tripperIdPointer(first.id),
      getAttributionSecret(),
      FIRST_COOKIE_MAX_AGE,
    );
    response.cookies.set(GRT_TRIPPER_FIRST_COOKIE, signed, firstCookieOptions());
  } else if (!first && storedFirstPointer) {
    response.cookies.delete(GRT_TRIPPER_FIRST_COOKIE);
  }

  return response;
}
