"use client";

import { META_PIXEL_ID } from "@/lib/constants/tracking/service-keys";
import type { CommerceValue } from "./commerce";
import { currentAnalyticsPage } from "./runtime";

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  loaded: boolean;
  version: string;
  push: Fbq;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const SCRIPT_ID = "rt-meta-pixel";

export function isMetaPixelConfigured(): boolean {
  return /^\d{10,20}$/.test(META_PIXEL_ID);
}

/** Meta's base-code queue, so calls made before fbevents.js loads are kept. */
function installQueue(): Fbq {
  if (window.fbq) return window.fbq;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = window._fbq ?? fbq;
  return fbq;
}

/**
 * Loads the pixel only where analytics may run: production host, a page
 * that analytics allows, and the visitor's granted consent (which covers
 * analytics and advertising). Idempotent.
 */
export function loadMetaPixel(): boolean {
  if (!isMetaPixelConfigured() || !currentAnalyticsPage()) return false;
  const fbq = installQueue();
  if (!document.getElementById(SCRIPT_ID)) {
    fbq("consent", "grant");
    fbq("init", META_PIXEL_ID);
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  } else {
    fbq("consent", "grant");
  }
  return true;
}

/** Stops sending events after consent is withdrawn in the same page. */
export function revokeMetaPixel(): void {
  window.fbq?.("consent", "revoke");
}

export function trackMetaPageView(): boolean {
  if (!loadMetaPixel()) return false;
  window.fbq!("track", "PageView");
  return true;
}

/** `transaction_id` doubles as eventID so Meta can deduplicate retries. */
export function trackMetaPurchase(
  params: CommerceValue & { transaction_id: string },
): boolean {
  if (!loadMetaPixel()) return false;
  const item = params.items[0];
  if (!item) return false;
  window.fbq!(
    "track",
    "Purchase",
    {
      value: params.value,
      currency: params.currency,
      content_type: "product",
      content_ids: [item.item_id],
      contents: [{ id: item.item_id, quantity: 1 }],
    },
    { eventID: params.transaction_id },
  );
  return true;
}
