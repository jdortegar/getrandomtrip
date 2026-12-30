import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { DashboardNavbarPrimaryLayout } from "@/components/app/dashboard/DashboardNavbarPrimaryLayout";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import { JsonLd } from "@/components/seo/JsonLd";
import Testimonials from "@/components/Testimonials/Testimonials";
import { TripperUnavailableNotice } from "@/components/tripper/TripperUnavailableNotice";
import { getAllTrippers, getTripperBySlug } from "@/lib/db/tripper-queries";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { getAllTestimonialsForTripper } from "@/lib/helpers/Tripper";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { toMetaDescription } from "@/lib/seo/metaDescription";
import {
  asNestedSchema,
  buildPersonSchema,
  buildWebPageSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import { getPublicProfile, getPublicProfileContent } from "@/lib/tripper-profile/public-page.server";

// A profile, its experiences and its reviews can change at any time.
export const dynamic = "force-dynamic";

/** Shared by the metadata and the page within one request. */
const loadTripper = cache(getTripperBySlug);

export async function generateStaticParams() {
  const trippers = await getAllTrippers();
  return trippers.map((t) => ({ tripper: t.tripperSlug }));
}

export async function generateMetadata(props: {
  params: Promise<{ locale?: string; tripper: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const [result, dict] = await Promise.all([loadTripper(params.tripper), getDictionary(locale)]);

  if (result.status !== "ok")
    return { title: "Randomtrip", robots: { index: false, follow: false } };

  const { view } = await getPublicProfileContent(result.tripper, locale);
  const { cover, name, portrait } = view.identity;
  const description =
    toMetaDescription(view.bio.body) || interpolateTemplate(dict.trippers.profileMeta.description, { name });

  return {
    title: `${name} | Randomtrip`,
    description,
    openGraph: {
      description,
      images: [{ url: cover.url || portrait.url || "/images/opengraph.png", width: 1200, height: 630 }],
      title: `${name} | Randomtrip`,
    },
  };
}

export default async function Page(props: {
  params: Promise<{ locale?: string; tripper: string }>;
}) {
  const params = await props.params;
  // Guard si viene vacío o 'undefined'
  if (!params?.tripper || params.tripper === "undefined") {
    redirect("/trippers");
  }

  const locale = hasLocale(params.locale) ? params.locale : "es";
  const [dict, tripperResult] = await Promise.all([getDictionary(locale), loadTripper(params.tripper)]);

  if (tripperResult.status === "not_found") return notFound();

  if (tripperResult.status === "inactive") {
    return (
      <DashboardNavbarPrimaryLayout>
        <TripperUnavailableNotice
          copy={dict.trippers.unavailable}
          ctaHref={pathForLocale(locale, "/trippers")}
          tripperName={tripperResult.name}
        />
      </DashboardNavbarPrimaryLayout>
    );
  }

  const { tripper } = tripperResult;
  const [{ view, ...profile }, testimonials] = await Promise.all([
    getPublicProfile(tripper, locale),
    getAllTestimonialsForTripper(tripper, locale),
  ]);
  const { cover, name, portrait } = view.identity;
  const path = `/trippers/${tripper.tripperSlug}`;

  return (
    <DashboardNavbarPrimaryLayout>
      <main>
        <JsonLd
          schema={buildWebPageSchema({
            breadcrumbs: [
              { name: schemaPageName(dict.trippers.meta.title), path: "/trippers" },
              { name, path },
            ],
            description: view.bio.body || undefined,
            homeLabel: dict.structuredData.breadcrumbHome,
            locale,
            mainEntity: asNestedSchema(
              buildPersonSchema(
                {
                  avatarUrl: portrait.url || null,
                  bio: view.bio.body || null,
                  heroImage: cover.url || null,
                  name,
                  slug: tripper.tripperSlug,
                },
                locale,
              ),
            ),
            name,
            path,
            type: "ProfilePage",
          })}
        />
        <TripperPublicProfile
          copy={dict.tripperPublicProfile}
          locale={locale}
          testimonials={
            <Testimonials
              testimonials={testimonials}
              title={dict.blogPage.detail.testimonials.replace("{name}", name)}
            />
          }
          typeCopy={dict.tripperProfileEditor.travelerTypes.types}
          view={view}
          {...profile}
        />
      </main>
    </DashboardNavbarPrimaryLayout>
  );
}
