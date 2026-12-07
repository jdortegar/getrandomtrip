import { buildAlternates } from "@/lib/seo/urls";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { GeoWelcomeToast } from "@/components/landing/GeoWelcomeToast";
import { currencyForCountry } from "@/lib/currency/config";
import {
  getWelcomeCountryName,
  resolveWelcomeCountry,
} from "@/lib/geo/welcome";
import { getWelcomeFlagSvg } from "@/lib/geo/welcome-flag.server";
import {
  getHomepageTestimonials,
  getRecentPublishedBlogs,
} from "@/lib/db/tripper-queries";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasLocale } from "@/lib/i18n/config";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import { getDiscoverableTrippers } from "@/lib/tripper/discovery.server";
import { HomePageClient } from "./HomePageClient";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildWebPageSchema, schemaPageName } from "@/lib/seo/schemas";

export async function generateMetadata(props: {
  params: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  const resolvedLocale = hasLocale(locale) ? locale! : "es";
  const dict = await getDictionary(resolvedLocale);
  const meta = dict.home.meta;
  return {
    alternates: buildAlternates(resolvedLocale, "/"),
    description: meta.description,
    openGraph: {
      description: meta.description,
      images: [DEFAULT_OG_IMAGE],
      title: meta.title,
      type: "website",
    },
    title: meta.title,
  };
}

export default async function HomePage(props: {
  params: Promise<{ locale?: string }>;
  searchParams: Promise<{ country?: string | string[] }>;
}) {
  const { locale } = await props.params;
  const resolvedLocale = hasLocale(locale) ? locale : "es";
  const [trippers, testimonials, blogPosts, dict, requestHeaders, query] =
    await Promise.all([
      getDiscoverableTrippers(),
      getHomepageTestimonials(resolvedLocale),
      getRecentPublishedBlogs(5, resolvedLocale),
      getDictionary(resolvedLocale),
      headers(),
      props.searchParams,
    ]);

  // Netlify's CDN sets x-country (IP-based ISO code); it is absent locally,
  // so ?country=XX stands in for it outside production.
  const welcomeCountry = resolveWelcomeCountry({
    allowOverride: process.env.NODE_ENV !== "production",
    headerCountry: requestHeaders.get("x-country"),
    overrideCountry: typeof query.country === "string" ? query.country : null,
  });

  const welcomeCurrency = currencyForCountry(welcomeCountry);

  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          description: dict.home.meta.description,
          locale: resolvedLocale,
          name: schemaPageName(dict.home.meta.title),
          path: "/",
        })}
      />
      {welcomeCountry ? (
        <GeoWelcomeToast
          countryCode={welcomeCountry}
          flagSvg={getWelcomeFlagSvg(welcomeCountry)}
          message={dict.home.geoWelcome.message.replace(
            "{country}",
            getWelcomeCountryName(welcomeCountry, resolvedLocale),
          )}
          description={
            welcomeCurrency
              ? dict.home.geoWelcome.currencyNote.replace("{currency}", welcomeCurrency)
              : undefined
          }
        />
      ) : null}
      <HomePageClient
        trippers={trippers}
        testimonials={testimonials}
        blogPosts={blogPosts}
      />
    </>
  );
}
