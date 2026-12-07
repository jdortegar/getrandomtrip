import type { Metadata } from "next";
import SecureRouteWrapper from "@/components/auth/SecureRouteWrapper";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { SECURE_TITLE_TEMPLATE } from "@/lib/dashboard/pageMetadata";

/** Localized fallback for account pages; each page sets its own title via the template. */
export async function generateMetadata(props: {
  params: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  const { account } = (await getDictionary(hasLocale(locale) ? locale : "es"))
    .pageMeta;
  return {
    robots: { index: false, follow: false },
    description: account.description,
    title: { default: account.title, template: SECURE_TITLE_TEMPLATE },
  };
}

export default function SecureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SecureRouteWrapper>{children}</SecureRouteWrapper>;
}
