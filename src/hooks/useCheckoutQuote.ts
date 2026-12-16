"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CheckoutPaymentSplit, CheckoutQuote } from "@/lib/types/CheckoutQuote";

interface RefreshOptions {
  promoCode?: string | null;
  save?: () => Promise<void>;
  /** Remembered and resent on every later refresh until replaced. */
  split?: CheckoutPaymentSplit;
}

/** Serialize mutations, not just responses: an older request must finish before
 * the next save/quote can change the same trip and its Stripe intent. */
export function useCheckoutQuote(tripId?: string) {
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  /** Last code the server accepted; a rejected code never replaces it. */
  const appliedPromo = useRef<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const currentTrip = useRef(tripId);
  const revision = useRef(0);
  const ready = useRef(false);
  const secret = useRef<string | null>(null);
  const lastOptions = useRef<RefreshOptions>({});
  const split = useRef<CheckoutPaymentSplit | null>(null);

  const refresh = useCallback(
    (options: RefreshOptions = {}) => {
      const version = ++revision.current;
      ready.current = false;
      secret.current = null;
      lastOptions.current = options;
      if (options.split) split.current = options.split;
      const body = {
        tripId,
        ...(options.promoCode !== undefined
          ? { promoCode: options.promoCode }
          : {}),
        ...(split.current ?? {}),
      };
      setPending(true);
      setError(null);
      setErrorCode(null);
      setQuote(null);
      const isCurrent = () =>
        currentTrip.current === tripId && revision.current === version;
      const run = queue.current
        .catch(() => {})
        .then(async () => {
          if (!tripId || currentTrip.current !== tripId) return null;
          try {
            await options.save?.();
            if (currentTrip.current !== tripId) return null;
            const response = await fetch("/api/stripe/payment-intent", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            const data = await response.json();
            if (isCurrent() && "code" in data) {
              if (response.ok) {
                appliedPromo.current = data.code ?? null;
                setPromoCode(appliedPromo.current);
              } else {
                // The server rejected this code: keep the previously applied
                // one, and retry with it instead of the rejected code.
                lastOptions.current = { ...options, promoCode: appliedPromo.current };
              }
            }
            if (!response.ok)
              throw Object.assign(new Error(data.error ?? "Could not refresh checkout"), { code: data.errorCode });
            // A USD 0 quote legitimately has no client secret: it is confirmed
            // without a charge. Its empty secret is falsy, so no card form shows.
            if (!Number.isFinite(data.total) || (data.total > 0 && !data.clientSecret))
              throw new Error("Invalid checkout quote");
            if (isCurrent()) {
              setQuote({ ...data, clientSecret: data.clientSecret ?? "" } as CheckoutQuote);
              ready.current = true;
              secret.current = data.clientSecret ?? null;
            }
            return data as CheckoutQuote;
          } catch (cause) {
            if (isCurrent()) {
              setErrorCode(cause instanceof Error && "code" in cause && typeof cause.code === "string" ? cause.code : null);
              setError(
                cause instanceof Error
                  ? cause.message
                  : "Could not refresh checkout",
              );
            }
            throw cause;
          } finally {
            if (isCurrent()) setPending(false);
          }
        });
      queue.current = run;
      return run;
    },
    [tripId],
  );

  const invalidate = useCallback(() => {
    currentTrip.current = undefined;
    ++revision.current;
    ready.current = false;
  }, []);

  useEffect(() => {
    currentTrip.current = tripId;
    const version = revision.current;
    // Defer startup so a discarded mount never starts a mutating request.
    void Promise.resolve()
      .then(() => {
        if (
          tripId &&
          currentTrip.current === tripId &&
          revision.current === version
        ) {
          return refresh();
        }
      })
      .catch(() => {});
    return invalidate;
  }, [tripId, refresh, invalidate]);

  return {
    quote,
    pending,
    error,
    errorCode,
    refresh,
    promoCode,
    retry: () => refresh(lastOptions.current),
    isReady: (expectedSecret?: string) =>
      ready.current &&
      currentTrip.current === tripId &&
      (!expectedSecret || expectedSecret === secret.current),
  };
}
