"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { CheckoutContactCard } from "@/components/app/checkout/CheckoutContactCard";
import { CheckoutPaymentModeCard } from "@/components/app/checkout/CheckoutPaymentModeCard";
import { CheckoutTravelDocumentsCard } from "@/components/app/checkout/CheckoutTravelDocumentsCard";
import {
  CheckoutTravelDetailsCard,
  type CheckoutIconDetailRow,
} from "@/components/app/checkout/CheckoutTravelDetailsCard";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import HeaderHero from "@/components/journey/HeaderHero";
import { useUserStore } from "@/store/slices/userStore";
import type { Logistics, Filters } from "@/store/slices/journeyStore";
import {
  applyPaxMultiplier,
  getBasePricePerPerson,
} from "@/lib/data/traveler-types";
import { getCardForType, getLevelById } from "@/lib/utils/experiencesData";
import { formatUSD } from "@/lib/format";
import {
  DEFAULT_PAX_DETAILS,
  paxDetailsEquals,
} from "@/lib/helpers/pax-details";
import type { PaxDetails } from "@/lib/types/PaxDetails";
import type { CheckoutFormFields, CheckoutTripFromApi } from "@/types/Checkout";
import type { BuyerTravelDocuments } from "@/types/documents";
import { normalizeCountryCodes, normalizeVisaCodes } from "@/lib/geo/countryOptions";
import type { XsedTravelType } from "@/types/core";
import { Button } from "@/components/ui/Button";
import { useCheckoutQuote } from "@/hooks/useCheckoutQuote";
import { parseCompanionEmails } from "@/lib/payments/companion-emails";
import { INDIVIDUAL_PAYMENT_WINDOW_MS } from "@/lib/payments/split-shares";
import type { CheckoutPaymentSplit } from "@/lib/types/CheckoutQuote";
import { calculatePaymentTotals } from "@/lib/helpers/payment-totals";
import { canSplitPayment, getCheckoutLevel, getCheckoutPaxDetails, getFixedCheckoutParty } from "@/lib/helpers/checkout-party";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toast } from "sonner";
import { hasLocale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { normalizeCountryToCode } from "@/lib/helpers/countryCode";
import { buildTripDetailRows, normalizeLevelForCatalog } from "@/components/app/checkout/buildTripDetailRows";
import {
  pickCheckoutTrip,
  CHECKOUT_TRIP_STATUSES,
} from "@/lib/helpers/checkout-trip";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { getFiltersCostBreakdown } from "@/lib/pricing";
import { useCheckoutTracking } from "@/lib/hooks/useCommerceTracking";
import { promoReasonFromErrorCode } from "@/lib/payments/promo-rules";

const usd = (n: number) => `USD ${n.toFixed(Number.isInteger(n) ? 0 : 2)}`;


const DEFAULT_CHECKOUT_FILTERS: Filters = {
  accommodationType: "any",
  arrivePref: "any",
  avoidDestinations: [],
  climate: "any",
  departPref: "any",
  maxTravelTime: "no-limit",
  transport: "plane",
};



function getBasePriceFromCatalog(
  travelType: string | null,
  experience: string | null,
): number {
  const type = travelType || "couple";
  return getBasePricePerPerson(type, experience);
}

function normalizeTripType(type: string): string {
  return type.trim().toLowerCase();
}

function logisticsFromTrip(trip: CheckoutTripFromApi, pax: number): Logistics {
  return {
    city: trip.originCity,
    country: trip.originCountry,
    endDate: trip.endDate ? new Date(trip.endDate) : undefined,
    nights: trip.nights,
    pax,
    startDate: trip.startDate ? new Date(trip.startDate) : undefined,
  };
}

function filtersFromTrip(trip: CheckoutTripFromApi): Filters {
  return {
    accommodationType: trip.accommodationType ?? "any",
    arrivePref: trip.arrivePref,
    avoidDestinations: trip.avoidDestinations ?? [],
    climate: trip.climate,
    departPref: trip.departPref,
    maxTravelTime: trip.maxTravelTime,
    transport: trip.transport,
  };
}

function CheckoutContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripIdParam = searchParams.get("tripId");
  const hasTripId = Boolean(tripIdParam?.trim());
  const locale = (params?.locale as string) ?? "es";
  const resolvedLocale = hasLocale(locale) ? locale : "es";

  const { data: session, status } = useSession();
  const { isAuthed } = useUserStore();

  const [dict, setDict] = useState<Dictionary | null>(null);
  const [trip, setTrip] = useState<CheckoutTripFromApi | null>(null);
  const [tripError, setTripError] = useState<string | null>(null);
  const [tripLoading, setTripLoading] = useState(true);
  const [promocode, setPromocode] = useState("");
  const [showPromocodeInput, setShowPromocodeInput] = useState(false);
  const payment = useCheckoutQuote(!tripLoading && trip && trip.id === tripIdParam?.trim() ? trip.id : undefined);
  const paxDetails = payment.quote?.paxDetails ?? (trip ? getCheckoutPaxDetails(trip) : DEFAULT_PAX_DETAILS);
  const checkoutLevel = payment.quote?.level ?? (trip ? getCheckoutLevel(trip) : "");
  const [isConfirming, setIsConfirming] = useState(false);
  const confirmingRef = useRef(false);
  const [paymentMode, setPaymentMode] = useState<CheckoutPaymentSplit["paymentMode"]>("TOTAL");
  const [companionEmails, setCompanionEmails] = useState<string[]>([]);
  const [emailsInvalid, setEmailsInvalid] = useState(false);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [showDisclaimerError, setShowDisclaimerError] = useState(false);
  // A saved INDIVIDUAL split comes back on reload: adopt its mode, and its
  // emails only while the form has none, so a refresh never overwrites edits.
  const quoteSplit = payment.quote?.paymentMode === "INDIVIDUAL" ? payment.quote.split : undefined;
  const [hydratedSplitIntent, setHydratedSplitIntent] = useState<string | null>(null);
  if (quoteSplit && payment.quote && hydratedSplitIntent !== payment.quote.paymentIntentId) {
    setHydratedSplitIntent(payment.quote.paymentIntentId);
    setPaymentMode("INDIVIDUAL");
    if (companionEmails.every((email) => !email.trim())) setCompanionEmails(quoteSplit.companionEmails);
  }
  // Compare only the visible slots, the same ones a calculation sends.
  const quotedEmailsChanged = Boolean(quoteSplit) &&
    Array.from({ length: Math.max(0, paxDetails.adults - 1) }, (_, i) =>
      (companionEmails[i] ?? "").trim().toLowerCase()).join("\n") !==
      quoteSplit!.companionEmails.join("\n");
  const splitErrorCode = payment.errorCode === "INVALID_COMPANION_EMAILS" ||
    payment.errorCode === "INDIVIDUAL_REQUIRES_COMPANIONS";
  // Never offer the full-total intent while the buyer chose to pay individually.
  // A code that covers the whole trip means USD 0: no card, and no split to pay.
  const isFree = payment.isReady() && payment.quote?.total === 0;
  const splitPending = !isFree && paymentMode === "INDIVIDUAL" && (!quoteSplit || quotedEmailsChanged);
  const appliedPromocode = payment.promoCode;
  const promoDiscount = payment.quote?.discountAmount ?? 0;
  const promoLoading = payment.pending || isConfirming;
  const promoRejection = promoReasonFromErrorCode(payment.errorCode);
  const paymentError = splitErrorCode ? null : payment.errorCode === "INVALID_TRIP_DATES"
    ? dict?.journey.checkout.errors.invalidDates ?? null
    : promoRejection
      ? dict?.journey.checkout.errors.promo[promoRejection] ?? payment.error
      : payment.error;
  const promoError = paymentError;
  const clientSecret = payment.isReady() && !splitPending ? payment.quote?.clientSecret || null : null;
  const onPaymentInfoSubmitted = useCheckoutTracking(trip?.id, trip?.type, clientSecret ? payment.quote : null);
  const contactFormRef = useRef<HTMLFormElement>(null);
  const documentsRef = useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState<CheckoutFormFields>({
    city: "",
    country: "",
    idDocument: "",
    name: "",
    phone: "",
    state: "",
    street: "",
    zipCode: "",
  });

  useEffect(() => {
    getDictionary(resolvedLocale).then(setDict);
  }, [resolvedLocale]);

  useEffect(() => {
    if (hasTripId) return;
    router.replace(pathForLocale(resolvedLocale, "/dashboard"));
  }, [hasTripId, resolvedLocale, router]);

  const [touchedFields, setTouchedFields] = useState<Partial<Record<keyof CheckoutFormFields, boolean>>>({});
  const sessionKey = JSON.stringify([status, session?.user?.id, session?.user?.name, session?.user?.phone, session?.user?.address]);
  const [previousSessionKey, setPreviousSessionKey] = useState<string | null>(null);
  if (previousSessionKey !== sessionKey) {
    setPreviousSessionKey(sessionKey);
    if (session?.user && status === "authenticated") {
      const addr = session.user.address ?? {};
      setFormData((prev) => ({
        city: touchedFields.city ? prev.city : addr.city || prev.city,
        country: touchedFields.country ? prev.country : normalizeCountryToCode(addr.country) || prev.country,
        idDocument: touchedFields.idDocument ? prev.idDocument : addr.idDocument || prev.idDocument,
        name: touchedFields.name ? prev.name : session.user?.name || prev.name,
        phone: touchedFields.phone ? prev.phone : session.user?.phone || prev.phone,
        state: touchedFields.state ? prev.state : addr.state || prev.state,
        street: touchedFields.street ? prev.street : addr.street || prev.street,
        zipCode: touchedFields.zipCode ? prev.zipCode : addr.zipCode || prev.zipCode,
      }));
    }
  }

  function handleChange(field: keyof CheckoutFormFields, value: string) {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  async function handleApplyPromocode() {
    const code = promocode.trim().toUpperCase();
    if (!code || !trip?.id || promoLoading || confirmingRef.current) return;
    setDisclaimerAccepted(false);
    try {
      await payment.refresh({ promoCode: code });
      setPromocode("");
      setShowPromocodeInput(false);
    } catch { /* The quote error is shown beside payment and promo controls. */ }
  }

  async function handleRemovePromocode() {
    if (!trip?.id || promoLoading || confirmingRef.current) return;
    setDisclaimerAccepted(false);
    try { await payment.refresh({ promoCode: null }); }
    catch { /* Keep confirmation blocked until the quote can be refreshed. */ }
  }

  const tripRequestKey = JSON.stringify([hasTripId, status, session?.user?.email, tripIdParam, resolvedLocale]);
  const [previousTripRequestKey, setPreviousTripRequestKey] = useState<string | null>(null);
  const [previousDictionary, setPreviousDictionary] = useState(dict);
  if (previousTripRequestKey !== tripRequestKey || previousDictionary !== dict) {
    setPreviousDictionary(dict);
    setPreviousTripRequestKey(tripRequestKey);
    setTripLoading(hasTripId && (status === "loading" || !!session?.user?.email));
    setTripError(null);
    if (!hasTripId || !session?.user?.email) setTrip(null);
  }

  useEffect(() => {
    if (!hasTripId || status === "loading" || !session?.user?.email) return;
    let cancelled = false;
    fetch("/api/trips")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) {
          setTripError(
            dict?.journey?.checkout?.errors?.loadTripsFailed ?? data.error,
          );
          setTrip(null);
          return;
        }
        const trips = (data.trips ?? []) as CheckoutTripFromApi[];
        const preferredId = tripIdParam?.trim();

        // If the requested trip exists but is already paid, redirect to dashboard
        if (preferredId) {
          const requestedTrip = trips.find((t) => t.id === preferredId);
          if (
            requestedTrip &&
            !CHECKOUT_TRIP_STATUSES.has(requestedTrip.status)
          ) {
            router.replace(pathForLocale(resolvedLocale, "/dashboard"));
            return;
          }
        }

        const byPreferredId = preferredId
          ? trips.find(
              (t) =>
                t.id === preferredId && CHECKOUT_TRIP_STATUSES.has(t.status),
            )
          : undefined;
        const picked = preferredId ? byPreferredId : pickCheckoutTrip(trips);
        if (!picked) {
          setTripError(
            dict?.journey?.checkout?.errors?.noTripToContinue ?? null,
          );
          setTrip(null);
          return;
        }
        setTrip(picked);
      })
      .catch(() => {
        if (!cancelled)
          setTripError(dict?.journey?.checkout?.errors?.loadTripFailed ?? null);
      })
      .finally(() => {
        if (!cancelled) setTripLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dict, hasTripId, session?.user?.email, status, tripIdParam, resolvedLocale, router]);

  // Buyer travel documents: linked = live, so they always prefill from the
  // buyer's profile (the trip snapshot is never read). A late prefill never
  // overwrites what the buyer already edited.
  const [buyerDocumentsState, setBuyerDocuments] = useState<{
    edited: boolean;
    value: BuyerTravelDocuments;
  }>({ edited: false, value: { nationalities: [], visas: [] } });
  const buyerDocuments = buyerDocumentsState.value;
  const [showDocumentErrors, setShowDocumentErrors] = useState(false);
  const tripId = trip?.id;

  useEffect(() => {
    if (!tripId || status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/user/documents")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { nationalities?: string[]; approvedVisas?: string[] } } | null) => {
        if (cancelled || !data?.user) return;
        const profile = {
          edited: false,
          value: {
            nationalities: normalizeCountryCodes(data.user.nationalities ?? []),
            visas: normalizeVisaCodes(data.user.approvedVisas ?? []),
          },
        };
        setBuyerDocuments((previous) => (previous.edited ? previous : profile));
      })
      .catch(() => { /* Prefill is optional; the buyer can still fill the card. */ });
    return () => {
      cancelled = true;
    };
  }, [tripId, status]);

  function handleBuyerDocumentsChange(next: BuyerTravelDocuments) {
    setBuyerDocuments({ edited: true, value: next });
  }

  const checkoutPax = trip
    ? Math.max(1, paxDetails.adults + paxDetails.minors)
    : 1;

  const logistics = trip ? logisticsFromTrip(trip, checkoutPax) : null;
  const filters = trip ? filtersFromTrip(trip) : null;
  const filtersResolved = filters ?? DEFAULT_CHECKOUT_FILTERS;
  const addons = {
    selected: Array.isArray(trip?.addons) ? trip!.addons! : [],
  };
  const basePriceUsd = trip
    ? ((trip.type === "xsed" ? undefined : trip.basePriceUsd) ??
      getBasePriceFromCatalog(normalizeTripType(trip.type), checkoutLevel) ??
      0)
    : 0;

  const avoidDestinations = filtersResolved.avoidDestinations ?? [];

  const effectiveLogistics = logistics;

  const previewTotals = calculatePaymentTotals({
    addons,
    avoidCount: avoidDestinations.length,
    basePriceUsd: applyPaxMultiplier(basePriceUsd, trip?.type ?? "", checkoutPax),
    filters: filtersResolved,
    logistics: effectiveLogistics ?? {
      city: "",
      country: "",
      nights: 1,
      pax: 1,
    },
  });

  useEffect(() => {
    if (!hasTripId) return;
    if (status === "loading") return;
    if (!session && !isAuthed) {
      const { openAuth } = useUserStore.getState();
      openAuth("signin");
    }
  }, [hasTripId, session, isAuthed, status]);

  const pax = checkoutPax;
  const filterBreakdown = getFiltersCostBreakdown(
    filtersResolved,
    pax,
    avoidDestinations.length,
  );
  const paymentTotals = payment.quote?.totals ?? previewTotals;
  const {
    addonsPerPax,
    basePerPax,
    cancelInsurancePerPax,
    filtersPerPax,
    totalPerPax,
    totalTrip,
  } = paymentTotals;
  const addonsPerPaxCombined = addonsPerPax + cancelInsurancePerPax;

  const travelType =
    trip?.type != null ? normalizeTripType(trip.type) : undefined;
  const experience = checkoutLevel || undefined;
  const startDateParamRaw = trip?.startDate ?? undefined;
  const startDateParam =
    typeof startDateParamRaw === "string" && startDateParamRaw.includes("T")
      ? startDateParamRaw.slice(0, 10)
      : (startDateParamRaw ?? undefined);

  const selectedLevel = (() => {
    if (!experience || !travelType) return null;
    const normalized = normalizeLevelForCatalog(experience);
    return (
      getLevelById(travelType, experience, resolvedLocale) ??
      (normalized ? getLevelById(travelType, normalized, resolvedLocale) : null)
    );
  })();
  // Derived from the already-resolved `basePriceUsd` (override-or-catalog,
  // server-resolved on `trip`) so this card's price never disagrees with the
  // total below — only the PAWS pax multiplier is applied client-side.
  const pricePerPerson = applyPaxMultiplier(
    basePriceUsd,
    travelType ?? "",
    pax,
  );
  const selectedTravelTypeInfo = (() => {
    if (!travelType) return null;
    const card = getCardForType(travelType, resolvedLocale);
    return {
      image: card?.img,
      label: card?.title,
      price: selectedLevel ? formatUSD(pricePerPerson) : undefined,
    };
  })();
  const selectedExperienceInfo = (() => {
    if (!selectedLevel) return null;
    const sum = dict?.journey?.summary;
    return {
      label: travelType === "xsed" ? (dict?.xsedBook.travelType[checkoutLevel as XsedTravelType] ?? selectedLevel.name) : selectedLevel.name,
      price: sum
        ? `${formatUSD(pricePerPerson)} ${sum.experiencePerPerson}`
        : "",
    };
  })();
  const backToJourneyHref = pathForLocale(resolvedLocale, "/journey");

  async function persistCheckoutTravelers(nextDetails: PaxDetails) {
    if (!trip?.id || confirmingRef.current) throw new Error("Checkout is busy");
    const details = getFixedCheckoutParty(trip.type, checkoutLevel) ?? nextDetails;
    const nextPax = details.adults + details.minors;
    if (nextPax === trip.pax && paxDetailsEquals(details, trip.paxDetails) && payment.isReady()) return;
    // A different number of companions invalidates the split: quote the total until recalculated.
    const splittable = canSplitPayment(details);
    const resetSplit = paymentMode === "INDIVIDUAL" && (details.adults !== paxDetails.adults || !splittable);
    if (resetSplit) {
      setDisclaimerAccepted(false);
      if (!splittable) setPaymentMode("TOTAL");
    }
    await payment.refresh({ ...(resetSplit ? { split: { paymentMode: "TOTAL" } } : {}), save: async () => {
      const response = await fetch("/api/trip-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: trip.id, pax: nextPax, paxDetails: details }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw Object.assign(new Error(data.errorCode === "INVALID_TRIP_DATES"
          ? dict?.journey.checkout.errors.invalidDates
          : data.error ?? dict?.journey?.checkout?.errors?.updateTripFailed), { code: data.errorCode });
      }
      const data = await response.json();
      setTrip((previous) => previous?.id === trip.id ? { ...previous,
        pax: nextPax, paxDetails: details,
        level: data.tripRequest?.level ?? getCheckoutLevel({ ...previous, pax: nextPax, paxDetails: details }),
      } : previous);
    } });
  }

  function handlePaymentModeChange(mode: CheckoutPaymentSplit["paymentMode"]) {
    if (mode === paymentMode || promoLoading || confirmingRef.current) return;
    setPaymentMode(mode);
    setDisclaimerAccepted(false);
    setShowDisclaimerError(false);
    setEmailsInvalid(false);
    if (mode === "TOTAL") void payment.refresh({ split: { paymentMode: "TOTAL" } }).catch(() => {});
  }

  function handleCompanionEmailChange(index: number, value: string) {
    setEmailsInvalid(false);
    setDisclaimerAccepted(false);
    setCompanionEmails((previous) => {
      const next = Array.from({ length: Math.max(0, paxDetails.adults - 1) }, (_, i) => previous[i] ?? "");
      next[index] = value;
      return next;
    });
  }

  async function handleCalculateShare() {
    if (promoLoading || confirmingRef.current) return;
    const slots = Math.max(0, paxDetails.adults - 1);
    const emails = Array.from({ length: slots }, (_, i) => companionEmails[i] ?? "");
    const parsed = parseCompanionEmails(emails, slots, session?.user?.email);
    if (!parsed) {
      setEmailsInvalid(true);
      return;
    }
    setDisclaimerAccepted(false);
    try {
      await payment.refresh({ split: { paymentMode: "INDIVIDUAL", companionEmails: parsed } });
    } catch { /* The quote error is shown on the payment mode card. */ }
  }

  function handlePaymentProcessingChange(processing: boolean) {
    confirmingRef.current = processing;
    setIsConfirming(processing);
  }

  /** Books a USD 0 trip on the server; returns an error message, or null once it is confirmed. */
  async function handleConfirmFree(): Promise<string | null> {
    const copy = dict?.journey?.checkout;
    if (!trip?.id) return copy?.freeConfirmFailed ?? null;
    try {
      const response = await fetch("/api/stripe/confirm-free", {
        body: JSON.stringify({ tripId: trip.id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { errorCode?: string };
        // The server's view of the total changed: drop the stale USD 0 quote and
        // its Confirm button by re-quoting (a rejected code surfaces as the quote error).
        void payment.refresh().catch(() => {});
        const reason = promoReasonFromErrorCode(data.errorCode);
        return (reason && copy?.errors.promo[reason]) || copy?.freeConfirmFailed || null;
      }
      window.location.href = `/${resolvedLocale}/checkout/success?free_trip=${encodeURIComponent(trip.id)}`;
      return null;
    } catch {
      return copy?.freeConfirmFailed ?? null;
    }
  }

  const onBeforeConfirm = async (): Promise<boolean> => {
    if (!hasTripId || !trip?.id || !payment.isReady() || splitPending) return false;
    if (paymentMode === "INDIVIDUAL" && !isFree && !disclaimerAccepted) {
      setShowDisclaimerError(true);
      toast.error(dict?.journey?.checkout?.paymentMode?.disclaimerRequired);
      return false;
    }
    const confirmedSecret = clientSecret;
    if (!session && !isAuthed) {
      useUserStore.getState().openAuth("signin");
      return false;
    }
    if (!session?.user?.email) {
      toast.error(dict?.journey?.checkout?.errors?.noValidSession);
      return false;
    }
    if (contactFormRef.current && !contactFormRef.current.reportValidity()) {
      return false;
    }
    if (buyerDocuments.nationalities.length === 0) {
      setShowDocumentErrors(true);
      // The pickers sit far above the confirm button: bring them into view.
      documentsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(dict?.journey?.checkout?.errors?.nationalitiesRequired);
      return false;
    }
    try {
      const documentsRes = await fetch(
        `/api/trips/${encodeURIComponent(trip.id)}/buyer-documents`,
        {
          body: JSON.stringify({
            nationalities: buyerDocuments.nationalities,
            visas: buyerDocuments.visas,
          }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        },
      );
      if (!documentsRes.ok) {
        toast.error(dict?.journey?.checkout?.errors?.saveTravelDocumentsFailed);
        return false;
      }
      const saveRes = await fetch("/api/user/update", {
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          address: {
            city: formData.city.trim(),
            country: formData.country.trim(),
            idDocument: formData.idDocument.trim(),
            state: formData.state.trim(),
            street: formData.street.trim(),
            zipCode: formData.zipCode.trim(),
          },
        }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!saveRes.ok) {
        const saveJson = (await saveRes.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(
          saveJson.error ?? dict?.journey?.checkout?.errors?.saveUserFailed,
        );
        return false;
      }
      return payment.isReady(confirmedSecret ?? undefined);
    } catch (err) {
      console.error("Checkout submit error:", err);
      toast.error(dict?.journey?.checkout?.errors?.connectionTryAgain);
      return false;
    }
  };

  if (!hasTripId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (status === "loading" || tripLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (status !== "authenticated" || !session?.user) {
    return null;
  }

  if (tripError || !trip) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-4">
        <p className="text-center text-gray-700">
          {tripError ?? dict?.journey?.checkout?.errors?.noTripFound}
        </p>
        <Button asChild variant="secondary">
          <Link href={backToJourneyHref}>
            {dict?.journey?.checkout?.volverButton}
          </Link>
        </Button>
      </div>
    );
  }

  if (!dict) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <LoadingSpinner />
      </div>
    );
  }

  const journey = dict.journey;
  const summary = journey.summary;
  const checkoutCopy = journey.checkout;
  const filterFeeDescription =
    filterBreakdown.optional === 0
      ? checkoutCopy.filterFeeLineNone
      : filterBreakdown.tripTotal === 0
        ? interpolateTemplate(checkoutCopy.filterFeeLineFirstFree, {
            optional: String(filterBreakdown.optional),
          })
        : interpolateTemplate(checkoutCopy.filterFeeLine, {
            billable: String(filterBreakdown.billable),
            optional: String(filterBreakdown.optional),
            pax: String(pax),
            unit: String(filterBreakdown.tierUnit),
          });
  const filterFeePaxLine = interpolateTemplate(checkoutCopy.filterFeePaxLine, {
    pax: String(pax),
  });
  const heroTitle = summary.title;
  const heroDescription = checkoutCopy.formDescription;

  const checkoutItemTileClass = cn(
    "bg-white p-4 rounded-xl shadow-sm",
    "ring-1 ring-gray-100",
  );
  const checkoutItemTileLabelClass = "font-normal text-gray-500 text-base";

  const checkoutIconDetailRows: CheckoutIconDetailRow[] = buildTripDetailRows({
    copy: dict,
    locale: resolvedLocale,
    showAddonPrices: true,
    trip: {
      ...trip,
      level: checkoutLevel,
      storedLevel: trip.level,
      startDate: startDateParam ?? null,
      originCity: logistics?.city,
      originCountry: logistics?.country,
    },
  });

  return (
    <div className="min-h-screen bg-ground">
      <HeaderHero
        description={heroDescription}
        fallbackImage="/images/hero-image-1.jpeg"
        subtitle=""
        title={heroTitle}
        videoSrc="/videos/hero-video-1.mp4"
      />

      <div className="container mx-auto px-4 py-12 md:px-20">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
          <CheckoutTravelDetailsCard
            addonsPerPaxCombined={addonsPerPaxCombined}
            appliedPromocode={appliedPromocode}
            basePerPax={basePerPax}
            checkoutCopy={checkoutCopy}
            checkoutIconDetailRows={checkoutIconDetailRows}
            checkoutItemTileClass={checkoutItemTileClass}
            checkoutItemTileLabelClass={checkoutItemTileLabelClass}
            filterFeeDescription={filterFeeDescription}
            filterFeePaxLine={filterFeePaxLine}
            filtersPerPax={filtersPerPax}
            onApplyPromocode={handleApplyPromocode}
            promoDiscount={promoDiscount}
            promoError={promoError}
            promoLoading={promoLoading}
            onPromocodeChange={setPromocode}
            onRemovePromocode={handleRemovePromocode}
            onSaveTravelers={persistCheckoutTravelers}
            onTogglePromocodeInput={() =>
              setShowPromocodeInput((previous) => !previous)
            }
            partyEditable={!isConfirming && !getFixedCheckoutParty(trip.type, checkoutLevel)}
            paxDetails={paxDetails}
            pricePerPerson={pricePerPerson}
            promocode={promocode}
            selectedExperienceLabel={selectedExperienceInfo?.label}
            selectedTravelTypeInfo={selectedTravelTypeInfo}
            showPromocodeInput={showPromocodeInput}
            summary={summary}
            totalPerPax={totalPerPax}
            totalTrip={totalTrip}
            usd={usd}
          />

          <div className="flex flex-col gap-8">
            <div ref={documentsRef}>
              <CheckoutTravelDocumentsCard
                checkoutCopy={checkoutCopy}
                locale={resolvedLocale}
                onChange={handleBuyerDocumentsChange}
                profileCopy={dict.profile}
                readOnly={isConfirming}
                showErrors={showDocumentErrors}
                value={buyerDocuments}
              />
            </div>

            {canSplitPayment(paxDetails) && !isFree ? (
              <CheckoutPaymentModeCard
                calculating={payment.pending && paymentMode === "INDIVIDUAL"}
                copy={checkoutCopy.paymentMode}
                deadlineHours={INDIVIDUAL_PAYMENT_WINDOW_MS / (60 * 60 * 1000)}
                disabled={isConfirming}
                disclaimerAccepted={disclaimerAccepted}
                emails={Array.from({ length: paxDetails.adults - 1 }, (_, i) => companionEmails[i] ?? "")}
                emailsError={emailsInvalid || splitErrorCode ? checkoutCopy.paymentMode.emailsInvalid : null}
                mode={paymentMode}
                onCalculate={() => { void handleCalculateShare(); }}
                onDisclaimerChange={(accepted) => {
                  setDisclaimerAccepted(accepted);
                  if (accepted) setShowDisclaimerError(false);
                }}
                onEmailChange={handleCompanionEmailChange}
                onModeChange={handlePaymentModeChange}
                share={quoteSplit && payment.quote && !splitPending ? {
                  companion: quoteSplit.companionShare,
                  maxTopUp: quoteSplit.maxTopUp.organizer,
                  minors: paxDetails.minors,
                  yours: payment.quote.total,
                } : null}
                showDisclaimerError={showDisclaimerError}
                usd={usd}
              />
            ) : null}

            <CheckoutContactCard
              checkoutCopy={checkoutCopy}
              clientSecret={clientSecret}
              currencyCopy={dict.currency}
              paymentNotice={splitPending && !payment.pending ? checkoutCopy.paymentMode.calculateFirst : null}
              formData={formData}
              formRef={contactFormRef}
              freeBooking={isFree ? { onConfirm: handleConfirmFree } : undefined}
              isXsed={trip?.type === "xsed"}
              onBack={() => router.back()}
              onBeforeConfirm={onBeforeConfirm}
              onFieldChange={handleChange}
              onPaymentInfoSubmitted={onPaymentInfoSubmitted}
              onPaymentProcessingChange={handlePaymentProcessingChange}
              onRetryPayment={() => { void payment.retry().catch(() => {}); }}
              paymentError={paymentError}
              paymentRecoveryHref={payment.errorCode === "INVALID_TRIP_DATES" ? `/${resolvedLocale}/dashboard/traveler` : undefined}
              retryLabel={dict.errorFallback.retry}
              sessionEmail={session?.user?.email || ""}
              summary={summary}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
