import { notFound } from "next/navigation";
import { SentryExamplePageClient } from "@/components/app/sentry/SentryExamplePageClient";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { staticPageMetadata } from "@/lib/seo/pageMetadata";

export const dynamic = "force-dynamic";
export const generateMetadata = staticPageMetadata("sentryExample");

export default async function SentryExamplePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return <SentryExamplePageClient copy={dict.sentryExample} />;
}
