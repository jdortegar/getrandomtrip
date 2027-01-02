import { getXsedCampaignCounter } from "@/lib/siteSettings";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildItemListSchema,
  buildWebPageSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import { canonicalUrl } from "@/lib/seo/urls";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  getPublicXsedBlogDropEntries,
  getCachedCurrentXsedDrop,
} from "@/lib/data/xsed";
import { AllDropsGrid } from "@/components/app/xsed/AllDropsGrid";
import { XsedInternalHero } from "@/components/app/xsed/XsedInternalHero";
import { CountDown } from "@/components/app/xsed/CountDown";
import Testimonials from "@/components/Testimonials/Testimonials";
import { getAllXsedTestimonials } from "@/lib/xsed/get-xsed-drop-testimonials";

type LocaleParams = { params: Promise<{ locale?: string | string[] }> };

export default async function XsedDropsPage(props: LocaleParams) {
  const params = await props.params;
  const raw = params?.locale;
  const locale = typeof raw === "string" ? raw : raw?.[0];
  const normalizedLocale = hasLocale(locale) ? locale : "es";
  const dict = await getDictionary(normalizedLocale);

  const [currentDrop, campaign] = await Promise.all([
    getCachedCurrentXsedDrop(),
    getXsedCampaignCounter(),
  ]);
  const { drops, hasMore } = await getPublicXsedBlogDropEntries(
    normalizedLocale,
    0,
    6,
  );
  const xsedTestimonials = await getAllXsedTestimonials();

  const name = schemaPageName(dict.xsedDropsPage.meta.title);
  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [
            { name: dict.nav.labelXsed, path: "/xsed" },
            { name, path: "/xsed/drops" },
          ],
          description: dict.xsedDropsPage.description,
          homeLabel: dict.structuredData.breadcrumbHome,
          locale: normalizedLocale,
          mainEntity: buildItemListSchema(
            drops.map((drop) => ({
              name: drop.title,
              url: canonicalUrl(normalizedLocale, `/blog/${drop.slug}`),
            })),
          ),
          name,
          path: "/xsed/drops",
          type: "CollectionPage",
        })}
      />
      <XsedInternalHero
        content={{ videoSrc: dict.xsedPage.hero.videoSrc }}
        dropsPage={dict.xsedDropsPage}
        hero={dict.xsedPage.hero}
      />
      <AllDropsGrid initialDrops={drops} initialHasMore={hasMore} />
      {currentDrop ? (
        <CountDown
          campaignStartDate={campaign.startDate}
          dropSlug={currentDrop.slug}
          initialWeekNumber={campaign.weekNumber}
          locale={normalizedLocale}
          soldCount={currentDrop.soldCount}
          totalSlots={currentDrop.totalSlots}
          useForm={true}
        />
      ) : null}
      <Testimonials
        eyebrow={dict.xsedPage.testimonials.eyebrow}
        subtitle={dict.xsedPage.testimonials.subtitle}
        testimonials={xsedTestimonials}
        title={dict.xsedPage.testimonials.title}
        variant="xsed"
        viewFullReviewLabel={dict.xsedPage.testimonials.viewFullReviewLabel}
      />
    </>
  );
}
