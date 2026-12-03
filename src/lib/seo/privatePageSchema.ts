import { resolveAdminPageHeading } from "@/components/app/dashboard/config/adminHeadings";
import { resolveTravelerPageHeading } from "@/components/app/dashboard/config/travelerHeadings";
import { resolveTripperPageHeading } from "@/components/app/dashboard/config/tripperHeadings";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { pathWithoutLocale } from "@/lib/i18n/pathForLocale";
import type { PageMetaKey } from "@/lib/types/dictionary";
import {
  buildWebPageSchema,
  schemaPageName,
  type WebPageSchemaType,
} from "@/lib/seo/schemas";

interface PageCopy {
  description: string;
  title: string;
  type?: WebPageSchemaType;
}

type Resolver = (dict: Dictionary, path: string) => PageCopy;

const fromPageMeta =
  (key: PageMetaKey, type?: WebPageSchemaType): Resolver =>
  (dict) => ({ ...dict.pageMeta[key], type });

/**
 * Private, flow and token routes (everything `isIndexablePath` rejects),
 * mapped to the same localized copy their own `generateMetadata` uses. Order
 * matters: the first match wins. Unmatched paths emit nothing — that is
 * either a 404 or a public page that renders its own, richer schema.
 */
const ROUTES: readonly [RegExp, Resolver][] = [
  [/^\/login$/, fromPageMeta("login")],
  [/^\/reset-password$/, fromPageMeta("resetPassword")],
  [/^\/verify-email$/, fromPageMeta("verifyEmail")],
  [/^\/tripper-invite$/, fromPageMeta("accessInvite")],
  [/^\/invite\/[^/]+$/, fromPageMeta("travelerInvite")],
  [/^\/review\/[^/]+$/, fromPageMeta("review")],
  [/^\/unsubscribe$/, fromPageMeta("unsubscribe")],
  [/^\/xsed\/book$/, fromPageMeta("xsedBook", "CheckoutPage")],
  [/^\/journey$/, (d) => ({ ...d.journey.meta, type: "CheckoutPage" })],
  [/^\/checkout$/, fromPageMeta("checkout", "CheckoutPage")],
  [/^\/checkout\/share\/[^/]+$/, fromPageMeta("shareCheckout", "CheckoutPage")],
  [
    /^\/checkout\/success$/,
    (d) => ({
      description: d.confirmation.page.resultDescription,
      title: d.confirmation.page.resultTitle,
    }),
  ],
  [
    /^\/checkout\/pending$/,
    (d) => ({ description: d.paymentPending.metaDescription, title: d.paymentPending.title }),
  ],
  [
    /^\/checkout\/failure$/,
    (d) => ({ description: d.paymentFailure.metaDescription, title: d.paymentFailure.title }),
  ],
  [/^\/dashboard\/trips\/[^/]+\/destination$/, fromPageMeta("tripDestination")],
  [/^\/dashboard\/tripper\/blog\/[^/]+\/preview$/, fromPageMeta("blogPreview")],
  [
    /^\/dashboard\/trips\/[^/]+$/,
    (d) => resolveTravelerPageHeading("/dashboard/traveler/trips/x", d.travelerDashboard.pageHeadings),
  ],
  [/^\/dashboard\/admin(\/|$)/, (d, p) => resolveAdminPageHeading(p, d.adminDashboard.pageHeadings)],
  [
    /^\/dashboard\/tripper(\/|$)/,
    (d, p) => resolveTripperPageHeading(p, d.tripperDashboard.pageHeadings),
  ],
  [
    /^\/dashboard\/traveler(\/|$)/,
    (d, p) => resolveTravelerPageHeading(p, d.travelerDashboard.pageHeadings),
  ],
  [/^\/email-signatures$/, (d) => d.emailSignatures.meta],
  [/^\/unauthorized$/, (d) => d.unauthorized.meta],
  [/^\/design-system$/, fromPageMeta("brandBook")],
  [/^\/design-system\/components$/, fromPageMeta("uiComponents")],
  [
    /^\/design-system\/tripper-profile-editor$/,
    (d) => ({
      description: d.designSystem.profileEditorCatalog.metaDescription,
      title: d.designSystem.profileEditorCatalog.metaTitle,
    }),
  ],
  [
    /^\/design-system\/tripper-profile-editor\/public$/,
    (d) => ({
      description: d.designSystem.profileEditorCatalog.metaDescription,
      title: d.designSystem.profileEditorCatalog.publicMetaTitle,
    }),
  ],
  [
    /^\/design-system\/tripper-profile-editor\/flow$/,
    (d) => ({
      description: d.designSystem.profileEditorExample.metaDescription,
      title: d.designSystem.profileEditorExample.metaTitle,
    }),
  ],
  [/^\/sentry-example-page$/, fromPageMeta("sentryExample")],
];

/**
 * WebPage JSON-LD for a private route, or null when the path isn't one. No
 * `url`/`@id`: token and account URLs are not canonical identifiers.
 */
export function privatePageSchema(
  rawPath: string,
  locale: Locale,
  dict: Dictionary,
): Record<string, unknown> | null {
  const path = pathWithoutLocale(rawPath.split(/[?#]/)[0]).replace(/\/+$/, "") || "/";
  const match = ROUTES.find(([pattern]) => pattern.test(path));
  if (!match) return null;
  const copy = match[1](dict, path);
  return buildWebPageSchema({
    description: copy.description,
    locale,
    name: schemaPageName(copy.title),
    type: copy.type,
  });
}
