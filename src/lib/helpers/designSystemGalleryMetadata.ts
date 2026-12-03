import type { Metadata } from "next";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { Locale } from "@/lib/i18n/config";
import type { PageMetaCopy } from "@/lib/types/dictionary";
import { pageMetadata } from "@/lib/seo/pageMetadata";

export function designSystemGalleryMetadata(
  locale: Locale,
  copy: PageMetaCopy,
): Metadata {
  return {
    ...pageMetadata(copy),
    alternates: {
      types: {
        "text/markdown": pathForLocale(locale, "/design-system/llms"),
      },
    },
  };
}
