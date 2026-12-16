import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/constants/tracking/service-keys", () => ({
  GTM_ID: "GTM-TEST123",
  GA_MEASUREMENT_ID: "G-TEST123",
  ANALYTICS_HOSTNAME: "getrandomtrip.com",
  META_PIXEL_ID: "1144162565059205",
}));

let runtime: typeof import("../runtime");
let events: typeof import("../gtm");
let consent: typeof import("../consent");
let meta: typeof import("../meta");
let appended: HTMLElement[];

const fbqCalls = () => (window.fbq?.queue ?? []) as unknown[][];

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  window.location.href = "https://getrandomtrip.com/";
  const values = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  window.dataLayer = [];
  delete window.fbq;
  delete window._fbq;
  appended = [];
  vi.spyOn(document, "getElementById").mockImplementation(
    (id) => appended.find((node) => node.id === id) ?? null,
  );
  vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
    appended.push(node as HTMLElement);
    return node;
  });
  runtime = await import("../runtime");
  events = await import("../gtm");
  consent = await import("../consent");
  meta = await import("../meta");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("does not load the pixel without granted consent", () => {
  runtime.configureAnalytics(window.location.pathname);
  expect(meta.loadMetaPixel()).toBe(false);
  expect(meta.trackMetaPageView()).toBe(false);
  expect(window.fbq).toBeUndefined();
  expect(appended).toHaveLength(0);
});

it("loads the pixel once after consent and initialises it with the pixel ID", () => {
  consent.saveAnalyticsConsent("granted");
  runtime.configureAnalytics(window.location.pathname);
  expect(meta.loadMetaPixel()).toBe(true);
  expect(meta.loadMetaPixel()).toBe(true);
  expect(
    appended.filter((node) => node.id === "rt-meta-pixel"),
  ).toHaveLength(1);
  expect((appended[0] as HTMLScriptElement).src).toBe(
    "https://connect.facebook.net/en_US/fbevents.js",
  );
  expect(fbqCalls()).toContainEqual(["init", "1144162565059205"]);
  expect(meta.trackMetaPageView()).toBe(true);
  expect(fbqCalls()).toContainEqual(["track", "PageView"]);
});

it("mirrors a validated purchase to Meta once, with the transaction as event ID", () => {
  window.location.href = "https://getrandomtrip.com/checkout/success";
  consent.saveAnalyticsConsent("granted");
  runtime.configureAnalytics(window.location.pathname);
  const payment = {
    transaction_id: "pi_abc123",
    value: 250,
    currency: "USD",
    items: [
      {
        item_id: "trip-solo",
        item_name: "Solo trip",
        item_category: "solo",
        quantity: 1,
        price: 250,
      },
    ],
  };
  expect(events.trackPurchase(payment)).toBe(true);
  expect(events.trackPurchase(payment)).toBe(false);
  const purchases = fbqCalls().filter(
    (call) => call[0] === "track" && call[1] === "Purchase",
  );
  expect(purchases).toEqual([
    [
      "track",
      "Purchase",
      {
        value: 250,
        currency: "USD",
        content_type: "product",
        content_ids: ["trip-solo"],
        contents: [{ id: "trip-solo", quantity: 1 }],
      },
      { eventID: "pi_abc123" },
    ],
  ]);
});

it("does not send a purchase that analytics rejects", () => {
  window.location.href = "https://getrandomtrip.com/checkout/success";
  consent.saveAnalyticsConsent("granted");
  runtime.configureAnalytics(window.location.pathname);
  const invalid = {
    transaction_id: "not-a-payment-intent",
    value: 250,
    currency: "USD",
    items: [{ item_id: "trip-solo", item_name: "Solo trip", item_category: "solo", quantity: 1, price: 250 }],
  };
  expect(events.trackPurchase(invalid)).toBe(false);
  expect(
    fbqCalls().some((call) => call[0] === "track" && call[1] === "Purchase"),
  ).toBe(false);
});

it("revokes the pixel's consent when it is withdrawn", () => {
  consent.saveAnalyticsConsent("granted");
  runtime.configureAnalytics(window.location.pathname);
  meta.loadMetaPixel();
  meta.revokeMetaPixel();
  expect(fbqCalls().at(-1)).toEqual(["consent", "revoke"]);
});
