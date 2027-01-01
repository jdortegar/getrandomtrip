import { getXsedCampaignCounter } from "@/lib/siteSettings";
import type { Metadata } from "next";

import { SecondaryHero } from "@/components/app/xsed/SecondaryHero";
import { CountDown } from "@/components/app/xsed/CountDown";
import { hasLocale } from "@/lib/i18n/config";
import { showTripperDiscovery } from "@/lib/deployment";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import { MultiColumnIconText } from "@/components/app/xsed/MultiColumnIconText";
import Testimonials from "@/components/Testimonials/Testimonials";
import { FaqBlock } from "@/components/display/FaqBlock";
import { XsedHero } from "@/components/app/xsed/XsedHero";
import { DropGrid } from "@/components/app/xsed/DropGrid";
import { getCachedCurrentXsedDrop, getXsedBlogDropsForGrid } from "@/lib/data/xsed";
import { getAllXsedTestimonials } from "@/lib/xsed/get-xsed-drop-testimonials";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildFAQPageSchema,
  buildWebPageSchema,
  buildXsedServiceSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import { canonicalUrl } from "@/lib/seo/urls";

type LocaleParams = { params: Promise<{ locale?: string | string[] }> };

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const raw = params?.locale;
  const locale = typeof raw === "string" ? raw : raw?.[0];
  const dict = await getDictionary(hasLocale(locale) ? locale : "es");
  const meta = dict.xsedPage.meta;

  return {
    description: meta.description,
    openGraph: {
      description: meta.openGraphDescription,
      images: [DEFAULT_OG_IMAGE],
      title: meta.openGraphTitle,
      type: "website",
    },
    title: meta.title,
  };
}

export default async function XsedPage(props: LocaleParams) {
  const params = await props.params;
  const raw = params?.locale;
  const locale = typeof raw === "string" ? raw : raw?.[0];
  const normalizedLocale = hasLocale(locale) ? locale : "es";
  const dict = await getDictionary(normalizedLocale);
  const [currentDrop, campaign] = await Promise.all([
    getCachedCurrentXsedDrop(),
    getXsedCampaignCounter(),
  ]);
  const allGridDrops = await getXsedBlogDropsForGrid(normalizedLocale);
  const gridDrops = allGridDrops.slice(0, 5);
  const xsedTestimonials = await getAllXsedTestimonials();
  const showTrippers = showTripperDiscovery();

  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [{ name: dict.nav.labelXsed, path: "/xsed" }],
          description: dict.xsedPage.meta.description,
          homeLabel: dict.structuredData.breadcrumbHome,
          locale: normalizedLocale,
          mainEntity: { "@id": `${canonicalUrl(normalizedLocale, "/xsed")}#service` },
          name: schemaPageName(dict.xsedPage.meta.title),
          path: "/xsed",
        })}
      />
      <JsonLd schema={buildFAQPageSchema(dict.xsedPage.faq.items)} />
      <JsonLd
        schema={buildXsedServiceSchema(normalizedLocale, {
          description: dict.xsedPage.meta.description,
          label: dict.nav.labelXsed,
        })}
      />
      <SecondaryHero
        content={dict.xsedPage.hero}
        id="xsed"
        locale={normalizedLocale}
        scrollIndicator
      />
      {currentDrop ? (
        <CountDown
          campaignStartDate={campaign.startDate}
          copy={dict.xsedPage.countdown}
          dropSlug={currentDrop.slug}
          initialWeekNumber={campaign.weekNumber}
          locale={normalizedLocale}
          soldCount={currentDrop.soldCount}
          totalSlots={currentDrop.totalSlots}
        />
      ) : null}
      <MultiColumnIconText content={dict.xsedPage.iconText} />
      <DropGrid content={dict.xsedPage.dropGrid} drops={gridDrops} />
      <FaqBlock
        className={gridDrops.length > 0 ? "pt-0!" : ""}
        copy={dict.xsedPage.faq}
        showDescription={showTrippers}
      />

      <XsedHero content={dict.xsedPage.xsedHero} />
      <Testimonials
        title={dict.xsedPage.testimonials.title}
        subtitle={dict.xsedPage.testimonials.subtitle}
        eyebrow={dict.xsedPage.testimonials.eyebrow}
        viewFullReviewLabel={dict.xsedPage.testimonials.viewFullReviewLabel}
        variant="xsed"
        testimonials={xsedTestimonials}
      />
    </>
  );
}
