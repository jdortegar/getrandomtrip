import type { Metadata } from "next";
import { ContactPageContent } from "@/components/app/contact/ContactPageContent";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasLocale } from "@/lib/i18n/config";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import HeaderHero from "@/components/journey/HeaderHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildWebPageSchema, schemaPageName } from "@/lib/seo/schemas";

type LocaleParams = { params: Promise<{ locale?: string | string[] }> };

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const raw = params?.locale;
  const locale = typeof raw === "string" ? raw : raw?.[0];
  const dict = await getDictionary(hasLocale(locale) ? locale : "es");
  const meta = dict.contactPage.meta;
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

export default async function ContactPage(props: LocaleParams) {
  const params = await props.params;
  const raw = params?.locale;
  const locale = typeof raw === "string" ? raw : raw?.[0];
  const dict = await getDictionary(hasLocale(locale) ? locale : "es");
  const c = dict.contactPage;

  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [{ name: dict.nav.labelContact, path: "/contact" }],
          description: c.meta.description,
          homeLabel: dict.structuredData.breadcrumbHome,
          locale: hasLocale(locale) ? locale : "es",
          name: schemaPageName(c.meta.title),
          path: "/contact",
          type: "ContactPage",
        })}
      />
      <HeaderHero
        className="h-[28vh]!"
        description={c.hero.description}
        fallbackImage="/images/hero-image-1.jpeg"
        subtitle=""
        title={c.hero.title}
        videoSrc="/videos/hero-video-1.mp4"
      />
      <div className="bg-neutral-50 text-ink">
        <section className="py-20">
          <div className="container mx-auto max-w-6xl px-4">
            <ContactPageContent copy={c} />
          </div>
        </section>
      </div>
    </>
  );
}
