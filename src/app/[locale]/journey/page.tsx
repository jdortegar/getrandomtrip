import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveJourneyPricing } from "@/lib/pricing/journey-pricing.server";
import { journeyPricingKey } from "@/lib/pricing/journey-pricing-context";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { getTravelerType } from "@/lib/data/traveler-types";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import { canonicalUrl } from "@/lib/seo/urls";
import { readAttributionSlug } from "@/lib/tripper/attribution-server";
import { getTripperJourneyContext } from "@/lib/db/tripper-queries";
import type { TripperContextState } from "@/types/tripper";
import JourneyPageClient from "./JourneyPageClient";

/**
 * Resolves the journey page's tripper state from the (already
 * liveness-re-validated) attribution slug — `not_found`/`inactive` map to
 * the same "none"/"unavailable" split the old client-side fetch to
 * `/api/trippers/[slug]/journey-context` used, but sourced from the
 * `grt_tripper` cookie server-side instead of a client-read `?tripper=`
 * query param (retired — the cookie/proxy now handles attribution
 * end-to-end, design "Data Flow").
 */
async function resolveTripperState(
  slug: string | null,
): Promise<TripperContextState> {
  if (!slug) return { status: "none" };
  try {
    const result = await getTripperJourneyContext(slug);
    if (result.status === "ok") return { status: "ok", context: result.context };
    if (result.status === "inactive") {
      return { status: "unavailable", name: result.name };
    }
    return { status: "none" };
  } catch (error) {
    // `getTripperJourneyContext` re-throws unexpected DB errors instead of
    // swallowing them into `{ status: "not_found" }` (review finding #7 —
    // that swallowing used to get memoized by `cache()` for the rest of
    // the request). Caught here, not inside the cached function, so the
    // failure is never memoized — a later call in the same request (e.g.
    // from `AttributionModeBanner`) can still succeed even if this didn't.
    console.error("resolveTripperState: getTripperJourneyContext threw", error);
    return { status: "none" };
  }
}

/**
 * Share-preview metadata. The page stays noindex, but links to it get pasted
 * into WhatsApp/Slack/social, so it carries full Open Graph + Twitter tags.
 * A known `?travelType=` tailors title/description to that traveler type.
 * `openGraph`/`twitter` are not deep-merged with the root layout, so the
 * image is repeated here (see DEFAULT_OG_IMAGE).
 */
export async function generateMetadata(props: {
  params: Promise<{ locale?: string }>;
  searchParams?: Promise<{ travelType?: string | string[] }>;
}): Promise<Metadata> {
  const params = await props.params;
  const search = await props.searchParams;
  const locale: Locale = hasLocale(params?.locale) ? params.locale : "es";
  const dict = await getDictionary(locale);
  const meta = dict.journey.meta;
  const travelType = getTravelerType(
    firstSearchValue(search?.travelType) ?? "",
    locale,
  );
  const title = travelType
    ? meta.typeTitle.replace("{type}", travelType.meta.label)
    : meta.title;
  const description = travelType?.content.hero.subtitle ?? meta.description;
  const url = travelType
    ? `${canonicalUrl(locale, "/journey")}?travelType=${travelType.meta.slug}`
    : canonicalUrl(locale, "/journey");
  return {
    description,
    openGraph: {
      description,
      images: [DEFAULT_OG_IMAGE],
      siteName: "Randomtrip",
      title,
      type: "website",
      url,
    },
    robots: { follow: false, index: false },
    title,
    twitter: {
      card: "summary_large_image",
      description,
      images: [DEFAULT_OG_IMAGE.url],
      title,
    },
  };
}

/** Match URLSearchParams.get when Next.js represents repeated keys as arrays. */
function firstSearchValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function JourneyPage(props: {
  params?: Promise<{ locale?: string }>;
  searchParams?: Promise<{ tripRequestId?: string | string[]; travelType?: string | string[]; draftId?: string | string[] }>;
}) {
  const tripperSlug = await readAttributionSlug();
  const tripperState = await resolveTripperState(tripperSlug);
  // Only forward the raw slug when it actually resolved to a live tripper —
  // a signature-valid-but-dead (deleted/deactivated) slug must never reach
  // the client/API payload, regardless of whether downstream layers
  // re-validate it (review finding #3, defense in depth).
  const validatedTripperSlug =
    tripperState.status === "ok" ? tripperSlug ?? undefined : undefined;
  const search = await props.searchParams;
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  const user = email ? await prisma.user.findUnique({ where: { email }, select: { id: true } }) : null;
  const type = firstSearchValue(search?.travelType) ?? "couple";
  const tripRequestId = firstSearchValue(search?.tripRequestId)?.trim() || undefined;
  const currentOverrides =
    tripperState.status === "ok" ? tripperState.context.priceOverrides : null;
  const resolved = await resolveJourneyPricing({
    currentOverrides,
    tripRequestId,
    type,
    userId: user?.id,
  });
  if (!resolved) notFound();
  // Pagar replaces the draft's Tripper with the current landing (or none), so
  // the journey shows the current landing's prices, never the draft's old
  // Tripper's. `resolved` only decides whether the lookup is allowed at all.
  const pricing = { ...resolved, overrides: currentOverrides };
  return (
    <JourneyPageClient
      params={props.params}
      pricing={{ ...pricing, binding: journeyPricingKey(email, tripRequestId, type) }}
      tripperSlug={validatedTripperSlug}
      tripperState={tripperState}
    />
  );
}
