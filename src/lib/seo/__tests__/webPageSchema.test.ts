import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { privatePageSchema } from "@/lib/seo/privatePageSchema";
import {
  asNestedSchema,
  buildItemListSchema,
  buildWebPageSchema,
  schemaPageName,
} from "@/lib/seo/schemas";
import { SITE_URL } from "@/lib/seo/urls";

const esDict = es as unknown as Dictionary;
const enDict = en as unknown as Dictionary;

describe("schemaPageName", () => {
  it("strips the brand suffix in its various forms", () => {
    expect(schemaPageName("Contacto | Randomtrip")).toBe("Contacto");
    expect(schemaPageName("Mis viajes - Randomtrip")).toBe("Mis viajes");
    expect(schemaPageName("Firmas de correo — Randomtrip")).toBe("Firmas de correo");
    expect(schemaPageName("Nosotros | Randomtrip — Arquitectura de la confianza")).toBe(
      "Nosotros",
    );
  });

  it("keeps titles that lead with the brand", () => {
    expect(schemaPageName("Randomtrip — Viajes")).toBe("Randomtrip — Viajes");
  });
});

describe("buildWebPageSchema", () => {
  it("links the page into the site graph with a canonical @id and a home-first breadcrumb", () => {
    const schema = buildWebPageSchema({
      breadcrumbs: [{ name: "Blog", path: "/blog" }],
      description: "D",
      homeLabel: "Home",
      locale: "en",
      name: "Blog",
      path: "/blog",
      type: "CollectionPage",
    });
    expect(schema).toMatchObject({
      "@context": "https://schema.org",
      "@id": `${SITE_URL}/en/blog#webpage`,
      "@type": "CollectionPage",
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      publisher: { "@id": `${SITE_URL}/#organization` },
      url: `${SITE_URL}/en/blog`,
    });
    expect(schema.breadcrumb).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", item: `${SITE_URL}/en`, name: "Home", position: 1 },
        { "@type": "ListItem", item: `${SITE_URL}/en/blog`, name: "Blog", position: 2 },
      ],
    });
  });

  it("publishes no url, @id or breadcrumb for private pages", () => {
    const schema = buildWebPageSchema({ locale: "es", name: "Login" });
    expect(schema).not.toHaveProperty("url");
    expect(schema).not.toHaveProperty("@id");
    expect(schema).not.toHaveProperty("breadcrumb");
    expect(schema["@type"]).toBe("WebPage");
  });
});

describe("buildItemListSchema / asNestedSchema", () => {
  it("numbers list items from 1", () => {
    const list = buildItemListSchema([
      { name: "A", url: "https://x/a" },
      { name: "B", url: "https://x/b" },
    ]);
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement).toEqual([
      { "@type": "ListItem", name: "A", position: 1, url: "https://x/a" },
      { "@type": "ListItem", name: "B", position: 2, url: "https://x/b" },
    ]);
  });

  it("drops @context from a nested node", () => {
    expect(asNestedSchema({ "@context": "c", "@type": "Person" })).toEqual({ "@type": "Person" });
  });
});

describe("privatePageSchema", () => {
  const cases: [string, string, string][] = [
    ["/login", es.pageMeta.login.title, "WebPage"],
    ["/en/invite/tok123", en.pageMeta.travelerInvite.title, "WebPage"],
    ["/checkout/share/abc", es.pageMeta.shareCheckout.title, "CheckoutPage"],
    ["/checkout", es.pageMeta.checkout.title, "CheckoutPage"],
    ["/journey", es.journey.meta.title, "CheckoutPage"],
    ["/dashboard/trips/abc/destination", es.pageMeta.tripDestination.title, "WebPage"],
    ["/dashboard/tripper/settings", es.tripperDashboard.pageHeadings.settings.title, "WebPage"],
    ["/dashboard/admin/payments", es.adminDashboard.pageHeadings.payments.title, "WebPage"],
    ["/dashboard/trips/abc", es.travelerDashboard.pageHeadings.trips.title, "WebPage"],
    ["/unauthorized", es.unauthorized.meta.title, "WebPage"],
  ];

  it.each(cases)("%s resolves to its own localized copy", (path, title, type) => {
    const locale = path.startsWith("/en/") ? "en" : "es";
    const schema = privatePageSchema(path, locale, locale === "en" ? enDict : esDict);
    expect(schema).toMatchObject({ "@type": type, inLanguage: locale, name: schemaPageName(title) });
    expect(schema).not.toHaveProperty("url");
  });

  it("ignores query strings and trailing slashes", () => {
    expect(privatePageSchema("/login/?next=/x", "es", esDict)).toMatchObject({
      name: schemaPageName(es.pageMeta.login.title),
    });
  });

  it("returns null for public or unknown paths", () => {
    expect(privatePageSchema("/blog", "es", esDict)).toBeNull();
    expect(privatePageSchema("/nope", "es", esDict)).toBeNull();
  });
});
