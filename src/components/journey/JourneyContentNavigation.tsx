"use client";

import { ArrowLeft, Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { isCompleteTransportOrderParam } from "@/lib/helpers/transport";
import { isJourneyStepReachable } from "@/lib/helpers/journey";
import {
  JourneyUserBadge,
  type JourneyUserBadgeLabels,
} from "@/components/journey/JourneyUserBadge";

interface Tab {
  id: string;
  label: string;
}

interface JourneyContentNavigationProps {
  activeTab: string;
  className?: string;
  completedTabIds?: string[];
  /**
   * Live per-tab completion that wins over the URL-based check (the details
   * draft lags the URL until the step is left). Same as JourneyProgressSidebar's,
   * so the top bar and the sidebar never disagree.
   */
  tabCompletionOverrides?: Record<string, boolean>;
  hideProfile?: boolean;
  onBack?: () => void;
  onTabChange: (tabId: string) => void;
  tabs: Tab[];
  userBadgeLabels: JourneyUserBadgeLabels;
}

export default function JourneyContentNavigation({
  activeTab,
  className,
  completedTabIds,
  tabCompletionOverrides,
  hideProfile = false,
  onBack,
  onTabChange,
  tabs,
  userBadgeLabels,
}: JourneyContentNavigationProps) {
  const searchParams = useSearchParams();
  const activeTabIndex = tabs.findIndex((item) => item.id === activeTab);

  const isTabComplete = (tabId: string): boolean => {
    const travelType = searchParams.get("travelType");
    const experience = searchParams.get("experience");
    const excuse = searchParams.get("excuse");
    const originCountry = searchParams.get("originCountry");
    const originCity = searchParams.get("originCity");
    const startDate = searchParams.get("startDate");
    const nights = searchParams.get("nights");
    switch (tabId) {
      case "budget":
        return !!(travelType && experience);
      case "excuse":
        return !!(travelType && experience && excuse);
      case "details":
        return !!(originCountry && originCity && startDate && nights);
      case "preferences":
        return isCompleteTransportOrderParam(
          searchParams.get("transportOrder"),
        );
      default:
        return false;
    }
  };

  const isCompletedTab = (tabId: string): boolean =>
    tabCompletionOverrides && tabId in tabCompletionOverrides
      ? tabCompletionOverrides[tabId]
      : completedTabIds
        ? completedTabIds.includes(tabId)
        : isTabComplete(tabId);
  const completions = tabs.map((tab) => isCompletedTab(tab.id));

  return (
    <nav
      className={cn("w-full bg-white border-b border-gray-200 py-4", className)} data-component="JourneyContentNavigation"
    >
      <div className="container mx-auto md:px-4">
        <div
          className={cn(
            "gap-4 items-center min-w-0",
            hideProfile
              ? "flex w-full justify-center"
              : "grid grid-cols-1 lg:grid-cols-[320px_1fr] justify-center md:justify-start",
          )}
        >
          {/* Left Section: User Profile & Back Button */}
          {!hideProfile && (
            <div
              className={cn(
                "flex gap-4 items-center justify-start px-4",
                "md:px-0",
              )}
            >
              <JourneyUserBadge labels={userBadgeLabels} />

              {/* Back Button */}
              {onBack && (
                <button
                  className="p-2 rounded-md hover:bg-gray-100 transition-colors shrink-0"
                  onClick={onBack}
                  type="button"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-600" />
                </button>
              )}
            </div>
          )}

          {tabs.length > 1 && (
            <div
              className={cn(
                "flex items-center gap-4 sm:gap-10 overflow-x-auto px-4 md:px-0 no-scrollbar w-full min-w-0",
                hideProfile
                  ? "justify-safe-center"
                  : "justify-start md:justify-safe-center",
              )}
            >
              {/* Right Section: Navigation Tabs */}
              {tabs.map((tab, index) => {
                const isActive = tab.id === activeTab;
                const isClickable = isJourneyStepReachable(
                  index,
                  activeTabIndex,
                  completions,
                );
                const stepNumber = index + 1;
                const isCompleted = completions[index];

                return (
                  <div key={tab.id} className="flex items-center gap-1">
                    {/* Numbered Circle or Check Icon — named for screen
                        readers, since below md the label shows only for the
                        current step. */}
                    <button
                      aria-current={isActive ? "step" : undefined}
                      aria-label={tab.label}
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full border transition-colors",
                        {
                          "border-primary bg-primary text-white":
                            isActive || isCompleted,
                          "border-gray-300 bg-gray-100 text-gray-400 opacity-60":
                            !isActive && !isCompleted,
                          "cursor-not-allowed": !isClickable,
                        },
                      )}
                      disabled={!isClickable}
                      onClick={() => onTabChange(tab.id)}
                      type="button"
                    >
                      {isCompleted ? (
                        <Check className="w-4 h-4" strokeWidth={3} />
                      ) : (
                        <span className="text-sm font-medium">
                          {stepNumber}
                        </span>
                      )}
                    </button>

                    {/* Bullet Point */}
                    <span
                      className={cn("text-sm", {
                        "text-gray-700": isActive,
                        "hidden text-gray-300 md:inline": !isActive,
                      })}
                    >
                      •
                    </span>

                    {/* Text Label */}
                    <button
                      className={cn(
                        "text-sm font-medium transition-colors whitespace-nowrap",
                        {
                          "text-ink": isActive,
                          // Below md only the current step is labelled, so
                          // every step fits without scrolling sideways.
                          "hidden text-gray-500 hover:text-gray-700 md:inline":
                            !isActive,
                          "cursor-not-allowed opacity-60": !isClickable,
                          "cursor-pointer": isClickable,
                        },
                      )}
                      disabled={!isClickable}
                      onClick={() => onTabChange(tab.id)}
                      type="button"
                    >
                      {tab.label}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
