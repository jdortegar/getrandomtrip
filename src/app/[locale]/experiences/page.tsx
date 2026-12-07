import { JsonLd } from "@/components/seo/JsonLd";
import { getPublicTravelerTypeSlugs, getTravelerType } from "@/lib/data/traveler-types";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  buildItemListSchema,
  buildWebPageSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import { canonicalUrl } from "@/lib/seo/urls";
import {
  readAttributionSlug,
  resolveLiveAttribution,
} from "@/lib/tripper/attribution-server";
import ExperiencesPageClient from "./ExperiencesPageClient";

export default async function ExperiencesPage(props: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ catalog?: string }>;
}) {
  const [params, search] = await Promise.all([
    props.params,
    props.searchParams,
  ]);
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const tripperContext =
    search?.catalog === "randomtrip"
      ? null
      : await resolveLiveAttribution(await readAttributionSlug());
  const dict = await getDictionary(locale);
  const types = getPublicTravelerTypeSlugs().flatMap((slug) => {
    const data = getTravelerType(slug, locale);
    return data
      ? [{ name: data.meta.label, url: canonicalUrl(locale, `/experiences/by-type/${slug}`) }]
      : [];
  });
  const name = schemaPageName(dict.experiences.meta.title);
  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [{ name, path: "/experiences" }],
          description: dict.experiences.hero.subtitle,
          homeLabel: dict.structuredData.breadcrumbHome,
          locale,
          mainEntity: buildItemListSchema(types),
          name,
          path: "/experiences",
          type: "CollectionPage",
        })}
      />
      <ExperiencesPageClient locale={locale} tripperContext={tripperContext} />
    </>
  );
}
