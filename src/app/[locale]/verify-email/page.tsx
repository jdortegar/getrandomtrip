import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { safeInviteReturnPath } from "@/lib/auth/inviteReturnPath";
import VerifyEmailClient from "@/components/auth/VerifyEmailClient";
import { staticPageMetadata } from "@/lib/seo/pageMetadata";

export const generateMetadata = staticPageMetadata("verifyEmail");

type Props = {
  params: Promise<{ locale?: string | string[] }>;
  searchParams: Promise<{ token?: string; next?: string }>;
};

export default async function VerifyEmailPage({ params, searchParams }: Props) {
  const resolvedParams = await params;
  const raw = resolvedParams?.locale;
  const localeStr = typeof raw === "string" ? raw : raw?.[0];
  const locale = hasLocale(localeStr) ? localeStr : "es";
  const { token, next } = await searchParams;
  const dict = await getDictionary(locale);

  return (
    <VerifyEmailClient
      token={token ?? null}
      nextPath={safeInviteReturnPath(next)}
      locale={locale}
      copy={dict.verifyEmailPage}
    />
  );
}
