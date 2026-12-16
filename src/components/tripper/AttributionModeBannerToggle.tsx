"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { TripperAttributionDict } from "@/lib/types/dictionary";

type DisplayMode = "tripper" | "randomtrip";

interface AttributionModeBannerToggleProps {
  copy: TripperAttributionDict;
  /**
   * Server-resolved starting mode (review finding #4): `"tripper"` when
   * there's a LIVE `grt_tripper` cookie, `"randomtrip"` when only the
   * longer-lived `grt_tripper_last_seen` cookie resolved (the visitor
   * previously toggled off, but can still switch back to `tripperName`).
   */
  initialMode: DisplayMode;
  tripperName: string;
  tripperSlug: string;
}

const CLOSED_EVENT = "grt:attribution-banner-closed-change";

/** Per-tripper sessionStorage key: closing one tripper's banner never hides another's. */
function closedKey(slug: string): string {
  return `grt:attribution-banner-closed:${slug}`;
}

function readClosed(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(closedKey(slug)) === "1";
  } catch {
    return false;
  }
}

function subscribeClosed(onChange: () => void) {
  window.addEventListener(CLOSED_EVENT, onChange);
  return () => window.removeEventListener(CLOSED_EVENT, onChange);
}

/**
 * Runs while the server HTML is parsed (before first paint) and hides the
 * banner when this tripper's banner was closed earlier in the session, so a
 * reload never flashes it. React removes the node right after hydration.
 */
function buildPrePaintScript(slug: string): string {
  return `(function(){try{var s=document.currentScript,e=s&&s.nextElementSibling;if(e&&sessionStorage.getItem(${JSON.stringify(closedKey(slug)).replace(/</g, "\\u003c")})==="1")e.hidden=true}catch(_){}})()`;
}

/**
 * Client half of `AttributionModeBanner` (design ADR-9) — the server half
 * resolves the initial slug/name/mode from the `grt_tripper` /
 * `grt_tripper_last_seen` cookies; this piece owns the toggle interaction.
 * The toggle only ever calls `POST /api/attribution/mode` — it never
 * touches `referredByTripperId` (spec "Banner toggle changes cookie only").
 * The banner can be closed (display-only: no request, no cookie change); the
 * closed state is kept per tripper in sessionStorage and only honored in
 * tripper mode, because in general-catalog mode the banner is the only way
 * back to the tripper's experiences. Copy is deliberately framed around which experiences are shown, not
 * around pricing.
 */
export function AttributionModeBannerToggle({
  copy,
  initialMode,
  tripperName,
  tripperSlug,
}: AttributionModeBannerToggleProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<DisplayMode>(initialMode);
  const [isPending, setIsPending] = useState(false);
  const pendingRef = useRef(false);
  const storedClosed = useSyncExternalStore(
    subscribeClosed,
    () => readClosed(tripperSlug),
    () => false,
  );
  const handleClose = useCallback(() => {
    try {
      window.sessionStorage.setItem(closedKey(tripperSlug), "1");
    } catch {
      // Storage unavailable: the close still applies for this page view only.
    }
    window.dispatchEvent(new Event(CLOSED_EVENT));
  }, [tripperSlug]);

  const handleToggle = async () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    const nextMode: DisplayMode = mode === "tripper" ? "randomtrip" : "tripper";
    setIsPending(true);
    try {
      const response = await fetch("/api/attribution/mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          nextMode === "tripper"
            ? { mode: "tripper", slug: tripperSlug }
            : { mode: "randomtrip" },
        ),
      });
      if (response.ok) {
        setMode(nextMode);
        // Already-rendered Server Component output (e.g. by-type page price
        // overrides baked into the initial HTML) does not update on its own
        // just because the cookie changed — force a re-render of the current
        // route's Server Components so prices reflect the new attribution
        // state immediately (review finding #5).
        router.refresh();
      }
    } finally {
      pendingRef.current = false;
      setIsPending(false);
    }
  };

  // `?catalog=randomtrip` (design ADR-8) is the by-type page's own,
  // per-request opt-out into base Randomtrip pricing for a single
  // non-offered type — read here via `useSearchParams()` (not prop-drilled
  // from the layout, which never receives `searchParams` for pages further
  // down the tree) so the banner's message can't contradict the page
  // content rendered directly below it (review finding #6). This never
  // changes the actual `grt_tripper` cookie — the toggle button is hidden
  // entirely on a `catalog=randomtrip` URL instead of offering a
  // cookie-level toggle whose label/effect wouldn't match this page-local,
  // per-request opt-out (e.g. the real cookie can still be in "tripper"
  // mode site-wide while this one type shows base pricing).
  const catalogOptOut = searchParams?.get("catalog") === "randomtrip";

  if (mode === "tripper" && storedClosed) return null;

  if (catalogOptOut) {
    return (
      <div className={cn("bg-primary text-white w-full")} data-component="AttributionModeBannerToggle">
        <div className={cn("flex flex-wrap gap-2 items-center justify-center px-4 py-2 rt-container text-center text-sm")}>
          <span>{copy.bannerRandomtripModeMessage}</span>
        </div>
      </div>
    );
  }

  const message =
    mode === "tripper"
      ? copy.bannerTripperModeMessage.replace("{name}", tripperName)
      : copy.bannerRandomtripModeMessage;
  const actionLabel =
    mode === "tripper"
      ? copy.bannerSwitchToRandomtrip
      : copy.bannerSwitchToTripper.replace("{name}", tripperName);

  return (
    <>
      {mode === "tripper" ? (
        <script
          dangerouslySetInnerHTML={{ __html: buildPrePaintScript(tripperSlug) }}
        />
      ) : null}
      <div
        className={cn("bg-primary relative text-white w-full")}
        data-component="AttributionModeBannerToggle"
        suppressHydrationWarning
      >
        <div className={cn("flex flex-wrap gap-2 items-center justify-center px-10 py-2 rt-container text-center text-sm")}>
          <span>{message}</span>
          <Button
            aria-busy={isPending}
            className={cn(
              "gap-1 leading-normal min-h-0 normal-case p-0 text-ground tracking-normal underline underline-offset-2",
              "hover:text-feature",
            )}
            disabled={isPending}
            onClick={handleToggle}
            type="button"
            variant="link"
          >
            {isPending ? <Loader2 aria-hidden className="animate-spin h-4 w-4" /> : null}
            {isPending ? copy.bannerSwitching : actionLabel}
          </Button>
        </div>
        {mode === "tripper" ? (
          <Button
            aria-label={copy.bannerClose}
            className={cn(
              "absolute gap-0 leading-normal min-h-0 normal-case p-1 right-2 text-ground top-1/2 tracking-normal",
              "-translate-y-1/2",
              "hover:text-feature",
            )}
            onClick={handleClose}
            type="button"
            variant="link"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </>
  );
}
