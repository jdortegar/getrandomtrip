import type { Metadata } from "next";
import { FaqBlock } from "@/components/display/FaqBlock";
import HeaderHero from "@/components/journey/HeaderHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import {
  buildFAQPageSchema,
  buildWebPageSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import Section from "@/components/layout/Section";

type LocaleParams = { params: Promise<{ locale?: string | string[] }> };

function resolveLocale(raw: string | string[] | undefined): Locale {
  const localeStr = typeof raw === "string" ? raw : raw?.[0];
  return hasLocale(localeStr) ? localeStr : "es";
}

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const locale = resolveLocale(params?.locale);
  const dict = await getDictionary(locale);
  const meta = dict.faqPage.meta;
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

export default async function FaqPage(props: LocaleParams) {
  const params = await props.params;
  const locale = resolveLocale(params?.locale);
  const dict = await getDictionary(locale);
  const { hero, block } = dict.faqPage;

  return (
    <>
      <JsonLd
        schema={{
          ...buildWebPageSchema({
            breadcrumbs: [{ name: schemaPageName(dict.faqPage.meta.title), path: "/faq" }],
            description: dict.faqPage.meta.description,
            homeLabel: dict.structuredData.breadcrumbHome,
            locale,
            name: schemaPageName(dict.faqPage.meta.title),
            path: "/faq",
            type: "FAQPage",
          }),
          mainEntity: buildFAQPageSchema(block.items).mainEntity,
        }}
      />
      <HeaderHero
        className="min-h-[40vh]!"
        description={hero.description}
        eyebrowColor="#E5A51C"
        fallbackImage="/images/hero-image-1.jpeg"
        subtitle={hero.eyebrow}
        title={hero.title}
        titleClassName="uppercase"
        videoSrc="/videos/hero-video-1.mp4"
      />
      <main>
        <Section>
          <FaqBlock copy={block} />
        </Section>
      </main>
    </>
  );
}
