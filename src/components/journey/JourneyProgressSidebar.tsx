"use client";

import { StatusIndicatorBadge } from "@/components/common/StatusIndicatorBadge";
import { isTripStartDateEligible } from "@/lib/helpers/tripCalendarDate";
import { useRef, useState, useEffect, useId } from "react";
import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { getHasExcuseStep } from "@/lib/helpers/excuse-helper";
import { isCompleteTransportOrderParam } from "@/lib/helpers/transport";
import { isJourneyStepReachable } from "@/lib/helpers/journey";
import { JOURNEY_ADDONS_ENABLED } from "config/journey-features";

interface Substep {
  description: string;
  id: string;
  title: string;
}

interface ContentTab {
  id: string;
  label: string;
  substeps: Substep[];
}

interface JourneyProgressSidebarProps {
  activeTab: string;
  activeSubstepId?: string;
  /** Tab IDs considered fully complete (used instead of search-param checks when provided). */
  completedTabIds?: string[];
  /** Optional localized descriptions for the existing completion indicators. */
  completionLabels?: { completed: string; incomplete: string };
  /**
   * Live per-tab completeness overrides keyed by tabId, e.g. `{ details: true }`.
   * Used instead of the internal search-param-based isTabComplete() check for
   * exactly the tab ids present as keys here — other tabs keep the existing
   * behavior unchanged. Needed for tabs (e.g. "details") whose caller stages
   * edits in local draft state and only flushes to the URL when the user
   * leaves the tab, so reading raw search params for that tab lags behind
   * real-time edits. Strictly additive: omit this prop for zero behavior
   * change (same as every existing caller).
   */
  tabCompletionOverrides?: Record<string, boolean>;
  /**
   * Live per-substep completeness overrides keyed by `${tabId}:${substepId}`.
   * Same rationale as tabCompletionOverrides, at the substep level. Composite
   * keys avoid any accidental cross-tab collision if two tabs ever reuse the
   * same substep id. Strictly additive: omit this prop for zero behavior
   * change (same as every existing caller).
   */
  substepCompletionOverrides?: Record<string, boolean>;
  /** Shown as a badge when add-ons substep exists but is disabled (journey flag). */
  addonsComingSoonLabel: string;
  /**
   * Journey booking only: a step past an unfinished one can't be opened
   * (same rule as the top step bar). Editors leave it off so any step opens.
   */
  lockUnreachableSteps?: boolean;
  className?: string;
  /** When provided, renders a "Label  XX%" header at the top of the sidebar. */
  progressLabel?: string;
  onStepClick?: (tabId: string, substepId?: string) => void;
  tabs: ContentTab[];
}

// Matches the `top-10` class on the vertical line div (2.5rem × 16px/rem).
const LINE_TOP_PX = 40;

export default function JourneyProgressSidebar({
  activeTab,
  activeSubstepId,
  completedTabIds,
  completionLabels,
  tabCompletionOverrides,
  substepCompletionOverrides,
  addonsComingSoonLabel,
  className,
  lockUnreachableSteps = false,
  progressLabel,
  onStepClick,
  tabs,
}: JourneyProgressSidebarProps) {
  const searchParams = useSearchParams();
  const completionId = useId();
  const lastSubstepRowRef = useRef<HTMLDivElement>(null);
  const [lastTabLineHeight, setLastTabLineHeight] = useState(0);

  useEffect(() => {
    const el = lastSubstepRowRef.current;
    if (!el) return;
    const measure = () => {
      setLastTabLineHeight(Math.max(0, el.offsetTop + 7 - LINE_TOP_PX));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const parent = el.offsetParent;
    if (parent) ro.observe(parent);
    return () => ro.disconnect();
  }, [activeTab]);

  const getActiveTabIndex = () => {
    return tabs.findIndex((tab) => tab.id === activeTab);
  };

  const activeIndex = getActiveTabIndex();

  const isTabComplete = (tabId: string): boolean => {
    const travelType = searchParams.get("travelType");
    const experience = searchParams.get("experience");
    const excuse = searchParams.get("excuse");
    const originCountry = searchParams.get("originCountry");
    const originCity = searchParams.get("originCity");
    const startDate = searchParams.get("startDate");
    const nights = searchParams.get("nights");
    const hasExcuseStep = getHasExcuseStep(travelType ?? "", experience);

    switch (tabId) {
      case "budget":
        return !!(travelType && experience);
      case "excuse":
        return !!(travelType && experience && (excuse || !hasExcuseStep));
      case "details":
        return !!(originCountry && originCity && isTripStartDateEligible(startDate, travelType ?? undefined) && Number(nights) > 0);
      case "preferences":
        return isCompleteTransportOrderParam(
          searchParams.get("transportOrder"),
        );
      default:
        return false;
    }
  };

  const isSubstepComplete = (tabId: string, substepId: string): boolean => {
    const travelType = searchParams.get("travelType");
    const experience = searchParams.get("experience");
    const excuse = searchParams.get("excuse");
    const originCountry = searchParams.get("originCountry");
    const originCity = searchParams.get("originCity");
    const startDate = searchParams.get("startDate");
    const nights = searchParams.get("nights");
    const transportOrder = searchParams.get("transportOrder");
    const addons = searchParams.get("addons");
    const hasExcuseStep = getHasExcuseStep(travelType ?? "", experience);

    if (tabId === "budget") {
      if (substepId === "travel-type") {
        return !!travelType;
      }
      if (substepId === "experience") {
        return !!experience;
      }
    }

    if (tabId === "excuse") {
      if (substepId === "reason") {
        return !!excuse || !hasExcuseStep;
      }
      if (substepId === "refine-details") {
        // Refine details are optional: the substep is done once an excuse is chosen.
        return !!excuse || !hasExcuseStep;
      }
    }

    if (tabId === "details") {
      if (substepId === "origin") {
        return !!(originCountry && originCity);
      }
      if (substepId === "dates") {
        return isTripStartDateEligible(startDate, travelType ?? undefined) && Number(nights) > 0;
      }
      if (substepId === "transport") {
        return !!transportOrder;
      }
      if (substepId === "pax") {
        return true;
      }
    }

    if (tabId === "preferences") {
      if (substepId === "filters") {
        return isCompleteTransportOrderParam(transportOrder);
      }
      if (substepId === "addons") {
        if (!JOURNEY_ADDONS_ENABLED) return true;
        return !!addons;
      }
    }

    return false;
  };

  const pct =
    completedTabIds != null
      ? Math.round((completedTabIds.length / tabs.length) * 100)
      : Math.round((tabs.filter((t) => isTabComplete(t.id)).length / tabs.length) * 100);

  const completions = tabs.map((tab) =>
    tabCompletionOverrides && tab.id in tabCompletionOverrides
      ? tabCompletionOverrides[tab.id]
      : completedTabIds
        ? completedTabIds.includes(tab.id)
        : isTabComplete(tab.id),
  );

  return (
    <aside
      className={cn(
        "w-full md:w-80 shrink-0 bg-white p-6 rounded-lg shadow-md",
        className,
      )} data-component="JourneyProgressSidebar"
    >
      {completionLabels && (
        <div className="sr-only">
          <span id={`${completionId}-completed`}>
            {completionLabels.completed}
          </span>
          <span id={`${completionId}-incomplete`}>
            {completionLabels.incomplete}
          </span>
          <span id={`${completionId}-coming-soon`}>{addonsComingSoonLabel}</span>
        </div>
      )}
      {progressLabel && (
        <div className="flex items-center justify-between mb-6">
          <span className="text-lg font-bold text-ink">
            {progressLabel}
          </span>
          <span className="text-lg font-bold text-primary">{pct ?? 0}%</span>
        </div>
      )}
      <div className="relative pl-5">
        {/* Steps */}
        <div className="space-y-8">
          {tabs.map((tab, tabIndex) => {
            const isActive = tab.id === activeTab;
            const isCompleted = completions[tabIndex];
            const isReachable =
              !lockUnreachableSteps ||
              isJourneyStepReachable(tabIndex, activeIndex, completions);
            const isUpcoming = tabIndex > activeIndex;
            const stepNumber = tabIndex + 1;
            const hasSubsteps = tab.substeps.length > 0;
            const lastTabIndex = tabs.length - 1;

            return (
              <div
                aria-describedby={
                  completionLabels
                    ? `${completionId}-${isCompleted ? "completed" : "incomplete"}`
                    : undefined
                }
                aria-disabled={!isReachable || undefined}
                className={cn(
                  "relative",
                  isReachable ? "cursor-pointer" : "cursor-not-allowed",
                )}
                key={tab.id}
                onClick={() => {
                  if (isReachable) onStepClick?.(tab.id);
                }}
                onKeyDown={(e) => {
                  if (!isReachable) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onStepClick?.(tab.id);
                  }
                }}
                role="button"
                tabIndex={isReachable ? 0 : -1}
              >
                {/* Connecting line from main circle to next step */}
                {tabIndex < tabs.length - 1 && (
                  <div
                    className={cn("absolute left-[20px] top-10 w-0.5", {
                      "bg-primary": isActive || isCompleted,
                      "bg-gray-300": !isActive && !isCompleted,
                    })}
                    style={{ bottom: "-2rem" }}
                  />
                )}

                {/* Vertical line for last step: from circle down to last substep bullet */}
                {tabIndex === lastTabIndex && hasSubsteps && isActive && (
                  <div
                    className="absolute left-[20px] top-10 w-0.5 bg-primary z-10"
                    style={{ height: lastTabLineHeight > 0 ? `${lastTabLineHeight}px` : 0 }}
                  />
                )}

                {/* Main Step Circle */}
                <div className="flex items-start gap-4">
                  <div className="relative z-10 shrink-0">
                    <div
                      className={cn(
                        "relative w-10 h-10 rounded-full flex items-center justify-center text-base font-bold transition-all",
                        {
                          "bg-primary text-white": isCompleted,
                          "bg-white border-2 border-primary text-primary":
                            isActive && !isCompleted,
                          "bg-white border-2 border-gray-300 text-gray-400":
                            !isActive && !isCompleted,
                        },
                      )}
                    >
                      {isCompleted ? (
                        <Check className="w-6 h-6" strokeWidth={3} />
                      ) : (
                        stepNumber
                      )}
                    </div>
                  </div>

                  {/* Main Step Heading */}
                  <div className="flex-1 pt-1">
                    <h2
                      className={cn("text-lg font-bold mb-6", {
                        "text-primary": isActive && !isCompleted,
                        "text-ink": isCompleted,
                        "text-gray-400": isUpcoming,
                      })}
                    >
                      {tab.label}
                    </h2>

                    {/* Substeps (only when this step is active) */}
                    {hasSubsteps && isActive && (
                      <div className="space-y-6 ml-0">
                        {tab.substeps.map((substep, substepIndex) => {
                          const isAddonsComingSoon =
                            tab.id === "preferences" &&
                            substep.id === "addons" &&
                            !JOURNEY_ADDONS_ENABLED;
                          const isSubstepActive =
                            isActive &&
                            (activeSubstepId
                              ? substep.id === activeSubstepId
                              : substepIndex === 0);
                          const substepKey = `${tab.id}:${substep.id}`;
                          const isSubstepCompleted = activeSubstepId
                            ? substepIndex <
                              tab.substeps.findIndex(
                                (s) => s.id === activeSubstepId,
                              )
                            : substepCompletionOverrides &&
                                substepKey in substepCompletionOverrides
                              ? substepCompletionOverrides[substepKey]
                              : isSubstepComplete(tab.id, substep.id);
                          const isLastSubstep =
                            substepIndex === tab.substeps.length - 1;

                          return (
                            <div
                              aria-describedby={
                                completionLabels
                                  ? `${completionId}-${isAddonsComingSoon ? "coming-soon" : isSubstepCompleted ? "completed" : "incomplete"}`
                                  : undefined
                              }
                              aria-disabled={isAddonsComingSoon}
                              className={cn(
                                "flex gap-3 items-start relative",
                                isAddonsComingSoon
                                  ? "cursor-not-allowed opacity-60"
                                  : "cursor-pointer",
                              )}
                              key={substep.id}
                              ref={tabIndex === lastTabIndex && isLastSubstep ? lastSubstepRowRef : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isAddonsComingSoon) return;
                                onStepClick?.(tab.id, substep.id);
                              }}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (isAddonsComingSoon) return;
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onStepClick?.(tab.id, substep.id);
                                }
                              }}
                              role="button"
                              tabIndex={isAddonsComingSoon ? -1 : 0}
                            >
                              {/* Horizontal line connecting to vertical timeline */}
                              <div
                                className={cn("absolute top-[7px] h-0.5", {
                                  "bg-primary":
                                    !isAddonsComingSoon &&
                                    (isSubstepActive || isSubstepCompleted),
                                  "bg-gray-300":
                                    isAddonsComingSoon ||
                                    (!isSubstepActive && !isSubstepCompleted),
                                })}
                                style={{ width: "40px", left: "-36px" }}
                              />

                              {/* Substep Bullet */}
                              <div className="relative z-10 shrink-0 mt-1">
                                <div
                                  className={cn("w-2 h-2 rounded-full", {
                                    "bg-primary":
                                      isSubstepCompleted && !isAddonsComingSoon,
                                    "bg-white border border-primary":
                                      isSubstepActive &&
                                      !isSubstepCompleted &&
                                      !isAddonsComingSoon,
                                    "bg-white border border-gray-300":
                                      isAddonsComingSoon ||
                                      (!isSubstepActive && !isSubstepCompleted),
                                  })}
                                />
                              </div>

                              {/* Substep Content */}
                              <div className="flex-1">
                                <h3
                                  className={cn(
                                    "mb-1 flex flex-wrap items-center gap-2 text-sm font-bold uppercase",
                                    {
                                      "text-primary":
                                        isSubstepActive && !isAddonsComingSoon,
                                      "text-gray-400":
                                        !isSubstepActive || isAddonsComingSoon,
                                    },
                                  )}
                                >
                                  {substep.title}
                                  {isAddonsComingSoon ? (
                                    <StatusIndicatorBadge
                                      family="availability"
                                      label={addonsComingSoonLabel}
                                      status="coming-soon"
                                    />
                                  ) : null}
                                </h3>
                                <p
                                  className={cn("text-xs leading-relaxed", {
                                    "text-gray-700":
                                      isSubstepActive && !isAddonsComingSoon,
                                    "text-gray-400":
                                      !isSubstepActive || isAddonsComingSoon,
                                  })}
                                >
                                  {substep.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
