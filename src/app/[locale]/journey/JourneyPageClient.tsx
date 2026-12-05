"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, use } from "react";
import { useJourneyPricingReady } from "@/hooks/useJourneyPricingReady";
import type { JourneyPricingContext } from "@/lib/pricing/journey-pricing-context";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import { useRouter, useSearchParams } from "next/navigation";
import JourneyContentNavigation from "@/components/journey/JourneyContentNavigation";
import HeaderHero from "@/components/journey/HeaderHero";
import JourneyMainContent from "@/components/journey/JourneyMainContent";
import JourneyProgressSidebar from "@/components/journey/JourneyProgressSidebar";
import JourneySummary from "@/components/journey/JourneySummary";
import { TripperUnavailableNotice } from "@/components/tripper/TripperUnavailableNotice";
import { DashboardNavbarPrimaryLayout } from "@/components/app/dashboard/DashboardNavbarPrimaryLayout";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { hasLocale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { getHasExcuseStep, showsExcuseStepInJourney } from "@/lib/helpers/excuse-helper";
import { filterContentTabsForUI, getAccordionForStep } from "@/lib/helpers/journey";
import { isTripStartDateEligible } from "@/lib/helpers/tripCalendarDate";
import { isCompleteTransportOrderParam } from "@/lib/helpers/transport";
import type { TripperContextState } from "@/types/tripper";
import { JOURNEY_ADDONS_ENABLED } from "config/journey-features";
import type { JourneyDetailsProgress } from "@/hooks/useJourneyDetailsProgress";
import type { DraftDetailsUrlValues } from "@/hooks/useJourneyDraftDetails";
import {
  clearPendingJourneyDraftIdSession,
  consumePendingJourneyDraftId,
  saveJourneyDraftQueryString,
} from "@/lib/helpers/journeyDraftStorage";

function getTabForSection(sectionId: string): string {
  switch (sectionId) {
    case "travel-type":
    case "experience":
      return "budget";
    case "reason":
    case "refine-details":
      return "excuse";
    case "pax":
    case "origin":
    case "dates":
    case "transport":
      return "details";
    case "filters":
    case "addons":
      return "preferences";
    default:
      return "budget";
  }
}

export function getInitialStepFromParams(params: URLSearchParams): {
  sectionId: string;
  tabId: string;
} {
  const travelType = params.get("travelType");
  const experience = params.get("experience");
  const excuse = params.get("excuse");
  const originCountry = params.get("originCountry");
  const originCity = params.get("originCity");
  const startDate = params.get("startDate");
  const nights = params.get("nights");
  const transportOrder = params.get("transportOrder");

  if (!travelType) return { tabId: "budget", sectionId: "travel-type" };
  if (!experience) return { tabId: "budget", sectionId: "travel-type" };
  const hasExcuseStep = getHasExcuseStep(travelType ?? "", experience ?? "");
  // Refine details are optional, so a chosen excuse completes the step.
  if (hasExcuseStep && !excuse) return { tabId: "excuse", sectionId: "reason" };
  if (!originCountry || !originCity)
    return { tabId: "details", sectionId: "origin" };
  if (!isTripStartDateEligible(startDate, travelType) || !(Number(nights) > 0)) return { tabId: "details", sectionId: "dates" };
  if (!isCompleteTransportOrderParam(transportOrder))
    return { tabId: "details", sectionId: "transport" };
  return { tabId: "preferences", sectionId: "filters" };
}

function JourneyPageContent({
  locale,
  pricing,
  tripperSlug,
  tripperState,
}: {
  locale?: string;
  pricing: JourneyPricingContext;
  tripperSlug?: string;
  tripperState: TripperContextState;
}) {
  const [mobileActionBarSlot, setMobileActionBarSlot] = useState<HTMLDivElement | null>(null);
  const router = useRouter();
  const pricingReady = useJourneyPricingReady(pricing.binding);
  const searchParams = useSearchParams();
  const [dict, setDict] = useState<Dictionary | null>(null);
  const [activeTab, setActiveTab] = useState("budget");
  const [openSectionId, setOpenSectionId] = useState("travel-type");
  const hasSyncedJourneyStateFromUrl = useRef(false);
  const journeyBarRef = useRef<HTMLDivElement>(null);

  // Live, draft-aware completion for the "details" tab's Origin/Dates/
  // Transport substeps — relayed here from JourneyMainContent (which owns
  // the draft state) so JourneyProgressSidebar (a sibling, not a child) can
  // show real-time dots instead of the stale ones its own search-param-based
  // check would produce while the user is actively editing. See
  // useJourneyDetailsProgress.ts for the full rationale.
  const [detailsProgress, setDetailsProgress] = useState<JourneyDetailsProgress>(
    { origin: false, dates: false, transport: false, complete: false },
  );
  const handleDetailsProgressChange = useCallback(
    (next: JourneyDetailsProgress) => {
      setDetailsProgress((prev) =>
        prev.origin === next.origin &&
        prev.dates === next.dates &&
        prev.transport === next.transport &&
        prev.complete === next.complete
          ? prev
          : next,
      );
    },
    [],
  );
  const detailsTabCompletionOverrides = useMemo(
    () => ({ details: detailsProgress.complete }),
    [detailsProgress.complete],
  );
  const detailsSubstepCompletionOverrides = useMemo(
    () => ({
      "details:origin": detailsProgress.origin,
      "details:dates": detailsProgress.dates,
      "details:transport": detailsProgress.transport,
    }),
    [detailsProgress.origin, detailsProgress.dates, detailsProgress.transport],
  );

  // Live Origin/Dates/Transport values relayed from JourneyMainContent (draft
  // + optimistic URL) so JourneySummary, a sibling, shows them as they're set.
  // Null until JourneyMainContent reports; the summary reads the URL then.
  const [liveDetails, setLiveDetails] = useState<DraftDetailsUrlValues | null>(null);

  const resolvedLocale = hasLocale(locale) ? locale : "es";

  useEffect(() => {
    getDictionary(resolvedLocale).then(setDict);
  }, [resolvedLocale]);

  useEffect(() => {
    const inUrl = searchParams.get("draftId");
    if (inUrl) {
      clearPendingJourneyDraftIdSession();
      return;
    }
    const id = consumePendingJourneyDraftId();
    const next = new URLSearchParams(searchParams.toString());
    if (next.get("draftId") === id) return;
    next.set("draftId", id);
    router.replace(`?${next.toString()}`, { scroll: false });
  }, [router, searchParams]);

  const journeyQuerySnapshot = searchParams.toString();
  useEffect(() => {
    const draftId = new URLSearchParams(journeyQuerySnapshot).get("draftId");
    if (!draftId) return;
    saveJourneyDraftQueryString(draftId, journeyQuerySnapshot);
  }, [journeyQuerySnapshot]);

  // Apply URL → tab/accordion once on load (e.g. shared link). In-flow URL updates from selections
  // do not change tab or accordion; users advance with Continue, sidebar, or summary edit.
  useEffect(() => {
    if (hasSyncedJourneyStateFromUrl.current) return;
    const { tabId, sectionId } = getInitialStepFromParams(searchParams);
    setActiveTab(tabId);
    setOpenSectionId(sectionId);
    hasSyncedJourneyStateFromUrl.current = true;
  }, [searchParams]);

  // Scroll only on user-driven step changes; the initial URL → tab sync must
  // keep the page at the top so the hero is visible on arrival.
  const scrollToJourneyBar = () => {
    journeyBarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    scrollToJourneyBar();
  };

  const handleStepClick = (tabId: string, substepId?: string) => {
    setActiveTab(tabId);
    setOpenSectionId(getAccordionForStep(tabId, substepId, travelType, JOURNEY_ADDONS_ENABLED));
    scrollToJourneyBar();
  };

  const handleSummaryEdit = (sectionId: string) => {
    setActiveTab(getTabForSection(sectionId));
    setOpenSectionId(sectionId);
    scrollToJourneyBar();
  };

  if (!dict || !pricingReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <LoadingSpinner />
      </div>
    );
  }

  if (tripperState.status === "unavailable") {
    return (
      <DashboardNavbarPrimaryLayout>
        <TripperUnavailableNotice
          copy={dict.trippers.unavailable}
          ctaHref={pathForLocale(resolvedLocale, "/trippers")}
          tripperName={tripperState.name}
        />
      </DashboardNavbarPrimaryLayout>
    );
  }

  const journey = dict.journey;
  const tripperContext =
    tripperState.status === "ok" ? tripperState.context : undefined;
  const travelType = searchParams.get("travelType");
  const experience = searchParams.get("experience");
  const hasExcuseStep = getHasExcuseStep(travelType ?? "", experience ?? "");
  // Listed before a level is picked too, so the step count doesn't change.
  const contentTabsForUI = filterContentTabsForUI(journey.contentTabs, {
    travelType,
    hasExcuseStep: showsExcuseStepInJourney(travelType, experience),
  });

  return (
    <div className="min-h-screen bg-ground">
      <HeaderHero
        description={journey.hero.description}
        fallbackImage="/images/hero-image-1.jpeg"
        subtitle={journey.hero.subtitle}
        title={journey.hero.title}
        tripperBadge={
          tripperContext
            ? {
                name: tripperContext.name,
                avatarUrl: tripperContext.avatarUrl,
                location: tripperContext.location,
              }
            : undefined
        }
        videoSrc="/videos/hero-video-1.mp4"
      />

      {/* Scroll target: stops just below the fixed h-16 site header. */}
      <div className="scroll-mt-16" id="journey-bar" ref={journeyBarRef}>
        <JourneyContentNavigation
          activeTab={activeTab}
          onTabChange={handleTabChange}
          tabCompletionOverrides={detailsTabCompletionOverrides}
          tabs={contentTabsForUI.map((tab) => ({ id: tab.id, label: tab.label }))}
          userBadgeLabels={journey.userBadge}
        />
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row w-full gap-8">
          <div className="lg:sticky lg:top-24 lg:self-start hidden lg:block">
            <JourneyProgressSidebar
              activeSubstepId={openSectionId}
              activeTab={activeTab}
              addonsComingSoonLabel={journey.mainContent.addonsComingSoon}
              completionLabels={journey.completionLabels}
              onStepClick={handleStepClick}
              substepCompletionOverrides={detailsSubstepCompletionOverrides}
              tabCompletionOverrides={detailsTabCompletionOverrides}
              tabs={contentTabsForUI}
            />
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start min-w-0 flex-1">
            <JourneyMainContent
              mobileActionBarSlot={mobileActionBarSlot}
              bookingPriceOverrides={pricing.bookingBound ? pricing.overrides : undefined}
              activeTab={activeTab}
              addonLabels={journey.addons}
              allowedLevelsByType={tripperContext?.allowedLevelsByType}
              allowedTypes={tripperContext?.allowedTypes}
              tripperPriceOverrides={tripperContext?.priceOverrides ?? null}
              detailsStepLabels={journey.detailsStep}
              localizedExcuses={journey.excuses}
              localizedRefineOptions={journey.refineDetailOptions}
              localizedTravelerTypes={dict.home.exploration.travelerTypes}
              mainContentLabels={journey.mainContent}
              onDetailsProgressChange={handleDetailsProgressChange}
              onLiveDetailsChange={setLiveDetails}
              onOpenSection={setOpenSectionId}
              onTabChange={handleTabChange}
              openSectionId={openSectionId}
              preferencesStepLabels={journey.preferencesStep}
              tripperBadge={
                tripperContext
                  ? {
                      name: tripperContext.name,
                      avatarUrl: tripperContext.avatarUrl,
                    }
                  : undefined
              }
              tripperSlug={tripperSlug}
            />
          </div>

          <JourneySummary
            addonLabels={journey.addons}
            filterOptions={journey.preferencesStep.filterOptions}
            liveDetails={liveDetails}
            tripperPriceOverrides={pricing.overrides}
            localizedExcuses={hasExcuseStep ? journey.excuses : undefined}
            onEdit={handleSummaryEdit}
            refineDetailOptions={
              hasExcuseStep ? journey.refineDetailOptions : undefined
            }
            summary={journey.summary}
            totalsLabels={{
              addonsPerPersonLabel: journey.checkout.addonsPerPersonLabel,
              filterFeeLabel: journey.checkout.filterFeeLabel,
              filterFeeLine: journey.checkout.filterFeeLine,
              filterFeeLineFirstFree: journey.checkout.filterFeeLineFirstFree,
              filterFeeLineNone: journey.checkout.filterFeeLineNone,
              filterFeePaxLine: journey.checkout.filterFeePaxLine,
              perPersonSectionTitle: journey.checkout.perPersonSectionTitle,
              subtotalPerPersonLabel: journey.checkout.subtotalPerPersonLabel,
              summaryHeroPriceCaption: journey.checkout.summaryHeroPriceCaption,
              totalLabel: journey.checkout.totalLabel,
            }}
          />

          {/* Portal target for JourneyMainContent's action bar on mobile —
              keeps Clear all/Back/Checkout below the trip summary there,
              while desktop keeps its own copy right under the step content
              (see JourneyMainContent's mobileActionBarSlot effect). */}
          <div className="w-full lg:hidden" id="mobile-action-bar-slot" ref={setMobileActionBarSlot} />
        </div>
      </div>
    </div>
  );
}

export default function JourneyPageClient(props: {
  pricing: JourneyPricingContext;
  params?: Promise<{ locale?: string }>;
  tripperSlug?: string;
  tripperState?: TripperContextState;
}) {
  const params = use(props.params ?? Promise.resolve({ locale: undefined }));
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <JourneyPageContent
        locale={params?.locale}
        pricing={props.pricing}
        tripperSlug={props.tripperSlug}
        tripperState={props.tripperState ?? { status: "none" }}
      />
    </Suspense>
  );
}
