"use client";

import { useState, useEffect, useRef } from "react";
import { DEFAULT_TRANSPORT_ORDER } from "@/components/journey/TransportSelector";

type UpdateQuery = (
  patch: Record<string, string | string[] | undefined>,
) => void;

export interface DraftDetailsUrlValues {
  originCountry: string;
  originCity: string;
  startDate: string | undefined;
  nights: number;
  transportOrder: string[];
}

export interface JourneyDraftDetailsResult {
  draftOriginCountry: string;
  draftOriginCity: string;
  draftStartDate: string | undefined;
  draftNights: number;
  draftTransportOrder: string[];
  setDraftOriginCountry: (v: string) => void;
  setDraftOriginCity: (v: string) => void;
  setDraftStartDate: (v: string | undefined) => void;
  setDraftNights: (v: number) => void;
  setDraftTransportOrder: (v: string[]) => void;
  effectiveOriginCountry: string;
  effectiveOriginCity: string;
  effectiveStartDate: string | undefined;
  effectiveNights: number;
  effectiveTransportOrder: string[];
  /**
   * Details values as the journey shows them, for readers of the real URL
   * (JourneySummary) to prefer: the draft while on the details tab and until
   * the flush reaches `urlValues`, then `urlValues`. `urlValues` come from
   * the optimistic query state, which runs ahead of `useSearchParams` by a
   * server round trip, so the real URL alone would flash empty in between.
   */
  liveDetails: DraftDetailsUrlValues;
  /**
   * Drops unsaved details ("Borrar todo"): resets the draft and skips the
   * flush that leaving the details tab would otherwise write back to the URL.
   */
  discardDraft: () => void;
}

/**
 * Manages draft state for the journey details tab.
 *
 * On entering the details tab: syncs URL values into local draft state.
 * On leaving the details tab: flushes draft values back to the URL.
 * While on the details tab: returns draft values as "effective" values.
 * On any other tab: returns committed URL values as "effective" values.
 */
export function useJourneyDraftDetails(
  activeTab: string,
  urlValues: DraftDetailsUrlValues,
  updateQuery: UpdateQuery,
): JourneyDraftDetailsResult {
  const [draftOriginCountry, setDraftOriginCountry] = useState("");
  const [draftOriginCity, setDraftOriginCity] = useState("");
  const [draftStartDate, setDraftStartDate] = useState<string | undefined>(
    undefined,
  );
  const [draftNights, setDraftNights] = useState(1);
  const [draftTransportOrder, setDraftTransportOrder] = useState<string[]>(
    DEFAULT_TRANSPORT_ORDER,
  );

  // Stable ref so the flush effect can call updateQuery without it being a dep.
  // useQuerySync returns a new function every render; listing it as a dep would
  // re-fire the flush effect on every render and risk double-flushing.
  const updateQueryRef = useRef(updateQuery);
  useEffect(() => {
    updateQueryRef.current = updateQuery;
  });

  const prevActiveTabRef = useRef(activeTab);
  // Set by discardDraft while on details; consumed by the next tab leave.
  const skipNextFlushRef = useRef(false);

  // URL snapshot taken in the render that left the details tab. Kept until
  // the URL changes (the flush landing, or any later edit), so the draft
  // covers the gap without ever going stale.
  const urlKey = JSON.stringify(urlValues);
  const [renderedTab, setRenderedTab] = useState(activeTab);
  const [awaitingFlushFromUrlKey, setAwaitingFlushFromUrlKey] = useState<
    string | null
  >(null);
  if (renderedTab !== activeTab) {
    setRenderedTab(activeTab);
    setAwaitingFlushFromUrlKey(renderedTab === "details" ? urlKey : null);
  }

  const inputKey = JSON.stringify([activeTab, urlValues]);
  const [previousInputKey, setPreviousInputKey] = useState<string | null>(null);
  if (previousInputKey !== inputKey) {
    setPreviousInputKey(inputKey);
    if (activeTab === "details") {
      setDraftOriginCountry(urlValues.originCountry);
      setDraftOriginCity(urlValues.originCity);
      setDraftStartDate(urlValues.startDate);
      setDraftNights(urlValues.nights);
      setDraftTransportOrder(urlValues.transportOrder);
    }
  }
  // Flush draft -> URL when leaving details step
  useEffect(() => {
    const leftDetails =
      prevActiveTabRef.current === "details" && activeTab !== "details";
    if (leftDetails && skipNextFlushRef.current) {
      skipNextFlushRef.current = false;
    } else if (leftDetails) {
      updateQueryRef.current({
        nights: String(draftNights),
        originCity: draftOriginCity || undefined,
        originCountry: draftOriginCountry || undefined,
        startDate: draftStartDate ?? undefined,
        transportOrder:
          draftTransportOrder.length === 4
            ? draftTransportOrder.join(",")
            : undefined,
      });
    }
    prevActiveTabRef.current = activeTab;
  }, [
    activeTab,
    draftOriginCity,
    draftOriginCountry,
    draftNights,
    draftStartDate,
    draftTransportOrder,
  ]);

  const effectiveOriginCountry =
    activeTab === "details" ? draftOriginCountry : urlValues.originCountry;
  const effectiveOriginCity =
    activeTab === "details" ? draftOriginCity : urlValues.originCity;
  const effectiveStartDate =
    activeTab === "details" ? draftStartDate : urlValues.startDate;
  const effectiveNights =
    activeTab === "details" ? draftNights : urlValues.nights;
  const effectiveTransportOrder =
    activeTab === "details" ? draftTransportOrder : urlValues.transportOrder;

  const liveDetails: DraftDetailsUrlValues =
    activeTab === "details" || awaitingFlushFromUrlKey === urlKey
      ? {
          originCountry: draftOriginCountry,
          originCity: draftOriginCity,
          startDate: draftStartDate,
          nights: draftNights,
          transportOrder: draftTransportOrder,
        }
      : urlValues;

  const discardDraft = () => {
    setDraftOriginCountry("");
    setDraftOriginCity("");
    setDraftStartDate(undefined);
    setDraftNights(1);
    setDraftTransportOrder(DEFAULT_TRANSPORT_ORDER);
    // Off the details tab there is no pending flush to skip.
    skipNextFlushRef.current = activeTab === "details";
  };

  return {
    discardDraft,
    liveDetails,
    draftOriginCountry,
    draftOriginCity,
    draftStartDate,
    draftNights,
    draftTransportOrder,
    setDraftOriginCountry,
    setDraftOriginCity,
    setDraftStartDate,
    setDraftNights,
    setDraftTransportOrder,
    effectiveOriginCountry,
    effectiveOriginCity,
    effectiveStartDate,
    effectiveNights,
    effectiveTransportOrder,
  };
}
