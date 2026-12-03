import type { Metadata } from "next";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { PageMetaCopy, PageMetaKey } from "@/lib/types/dictionary";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og";
import { SECURE_TITLE_TEMPLATE } from "@/lib/dashboard/pageMetadata";

const NOINDEX = { follow: false, index: false } as const;

/**
 * Full share-preview metadata for one page. `openGraph`/`twitter` replace
 * (not merge with) the parent's blocks, so the image is repeated here; their
 * title/description are left out on purpose — Next.js fills them from the
 * resolved page title/description, which keeps child segments (e.g. checkout
 * results under the checkout layout) from inheriting this page's text.
 * `title` is absolute so the secure layout's template can't double the
 * suffix, and it passes that template on to children.
 */
export function pageMetadata(
  copy: PageMetaCopy,
  options: { index?: boolean; url?: string } = {},
): Metadata {
  const { description, title } = copy;
  return {
    description,
    openGraph: {
      images: [DEFAULT_OG_IMAGE],
      siteName: "Randomtrip",
      type: "website",
      ...(options.url ? { url: options.url } : {}),
    },
    ...(options.index ? {} : { robots: NOINDEX }),
    title: { absolute: title, template: SECURE_TITLE_TEMPLATE },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * `generateMetadata` for a page (or the layout wrapping a client page) whose
 * copy lives in `dict.pageMeta[key]`. Noindex: these are flow, account and
 * token pages that get shared as links but must stay out of search.
 */
export function staticPageMetadata(key: PageMetaKey) {
  return async function generateMetadata(props: {
    params: Promise<{ locale?: string | string[] }>;
  }): Promise<Metadata> {
    const raw = (await props.params)?.locale;
    const locale = typeof raw === "string" ? raw : raw?.[0];
    const dict = await getDictionary(hasLocale(locale) ? locale : "es");
    return pageMetadata(dict.pageMeta[key]);
  };
}
