import { JsonLd } from "@/components/seo/JsonLd";
import { buildWebPageSchema, schemaPageName } from "@/lib/seo/schemas";
import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/layout/LegalDocumentPage";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";

type LocaleParams = { params: Promise<{ locale?: string | string[] }> };

function resolveLocale(raw: string | string[] | undefined): Locale {
  const localeStr = typeof raw === "string" ? raw : raw?.[0];
  return hasLocale(localeStr) ? localeStr : "es";
}

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const locale = resolveLocale(params?.locale);
  const dict = await getDictionary(locale);
  const meta = dict.legalCookies.meta;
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

export default async function CookiesPage(props: LocaleParams) {
  const params = await props.params;
  const locale = resolveLocale(params?.locale);
  const dict = await getDictionary(locale);
  const name = schemaPageName(dict.legalCookies.meta.title);
  return (
    <>
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [{ name, path: "/cookies" }],
          description: dict.legalCookies.meta.description,
          homeLabel: dict.structuredData.breadcrumbHome,
          locale,
          name,
          path: "/cookies",
        })}
      />
      <LegalDocumentPage document={dict.legalCookies} locale={locale} />
    </>
  );
}
