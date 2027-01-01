"use client";

import { useMemo } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import {
  normalizeMaxTravelTimeKey,
  parseTransportOrderParam,
  normalizeJourneyFilterValue,
} from "@/lib/helpers/transport";

export interface JourneySearchParamsValues {
  travelType: string | undefined;
  experience: string | undefined;
  excuse: string | undefined;
  refineDetails: string[];
  originCountry: string;
  originCity: string;
  startDate: string | undefined;
  nights: number;
  /** Ranked transport ids, favorite first; empty means no preference. */
  transportOrder: string[];
  departPref: string | undefined;
  arrivePref: string | undefined;
  maxTravelTime: string | undefined;
  climate: string | undefined;
  accommodationType: string | undefined;
  avoidDestinations: string[];
  addons: string | undefined;
  /** Draft trip request id for checkout upsert; set when user saves to checkout. */
  tripRequestId: string | undefined;
  /** "Travellers" substep values (group/family/paws only). Undefined when not yet set. */
  paxAdults: number | undefined;
  paxMinors: number | undefined;
  paxPets: number | undefined;
}

function parsePaxCountParam(raw: string | null): number | undefined {
  if (raw == null) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : undefined;
}

export function useJourneySearchParams(
  searchParams: ReadonlyURLSearchParams,
): JourneySearchParamsValues {
  const travelType = useMemo(
    () => searchParams.get("travelType") || undefined,
    [searchParams],
  );
  const experience = useMemo(
    () => searchParams.get("experience") || undefined,
    [searchParams],
  );
  const excuse = useMemo(
    () => searchParams.get("excuse") || undefined,
    [searchParams],
  );
  const refineDetails = useMemo(() => {
    const raw = searchParams.get("refineDetails");
    if (!raw) return [] as string[];
    return raw.split(",").filter(Boolean);
  }, [searchParams]);
  const originCountry = useMemo(
    () => searchParams.get("originCountry") || "",
    [searchParams],
  );
  const originCity = useMemo(
    () => searchParams.get("originCity") || "",
    [searchParams],
  );
  const startDate = useMemo(
    () => searchParams.get("startDate") || undefined,
    [searchParams],
  );
  const nights = useMemo(() => {
    const raw = searchParams.get("nights");
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [searchParams]);
  const transportOrderRaw = searchParams.get("transportOrder");
  const transportOrder = useMemo(
    () => parseTransportOrderParam(transportOrderRaw),
    [transportOrderRaw],
  );
  const departPref = useMemo(
    () =>
      normalizeJourneyFilterValue(searchParams.get("departPref")) || undefined,
    [searchParams],
  );
  const arrivePref = useMemo(
    () =>
      normalizeJourneyFilterValue(searchParams.get("arrivePref")) || undefined,
    [searchParams],
  );
  const maxTravelTime = useMemo(
    () =>
      normalizeMaxTravelTimeKey(searchParams.get("maxTravelTime")) || undefined,
    [searchParams],
  );
  const climate = useMemo(
    () => normalizeJourneyFilterValue(searchParams.get("climate")) || undefined,
    [searchParams],
  );
  const accommodationType = useMemo(
    () =>
      normalizeJourneyFilterValue(searchParams.get("accommodationType")) ||
      undefined,
    [searchParams],
  );
  const avoidDestinations = useMemo(
    () =>
      (searchParams.get("avoidDestinations") ?? "")
        .split(",")
        .map((city) => city.trim())
        .filter(Boolean),
    [searchParams],
  );
  const addons = useMemo(
    () => searchParams.get("addons") || undefined,
    [searchParams],
  );
  const tripRequestId = useMemo(() => {
    const raw = searchParams.get("tripRequestId")?.trim();
    return raw && raw.length > 0 ? raw : undefined;
  }, [searchParams]);
  const paxAdults = useMemo(
    () => parsePaxCountParam(searchParams.get("paxAdults")),
    [searchParams],
  );
  const paxMinors = useMemo(
    () => parsePaxCountParam(searchParams.get("paxMinors")),
    [searchParams],
  );
  const paxPets = useMemo(
    () => parsePaxCountParam(searchParams.get("paxPets")),
    [searchParams],
  );

  return {
    travelType,
    experience,
    excuse,
    refineDetails,
    originCountry,
    originCity,
    startDate,
    nights,
    transportOrder,
    departPref,
    arrivePref,
    maxTravelTime,
    climate,
    accommodationType,
    avoidDestinations,
    addons,
    tripRequestId,
    paxAdults,
    paxMinors,
    paxPets,
  };
}
