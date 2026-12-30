"use client";

import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import type { TripperDashboardDict } from "@/lib/types/dictionary";
import {
  TRIPPER_TIER_ORDER,
  type TripperTierCopy,
  type TripperTierLevel,
} from "@/types/tripper";

const TIER_ORDER = TRIPPER_TIER_ORDER;

interface TripperSettingsAccountCardProps {
  copy: TripperDashboardDict["settingsProfile"]["account"];
  tierLabels: TripperTierCopy;
  tierDescriptions: TripperTierCopy;
  email: string;
  tierLevel: string;
  /** Fraction 0–1 (e.g. 0.15 means 15%). */
  commission: number;
}

/** @deprecated Replaced by My Profile (`/dashboard/tripper/profile`). Do not add changes here. */
export function TripperSettingsAccountCard({
  copy,
  tierLabels,
  tierDescriptions,
  email,
  tierLevel,
  commission,
}: TripperSettingsAccountCardProps) {
  const tierKey = (
    TIER_ORDER.includes(tierLevel as TripperTierLevel)
      ? tierLevel
      : "wanderer"
  ) as TripperTierLevel;
  const tierIndex = TIER_ORDER.indexOf(tierKey);
  const commissionPct = Math.round(commission * 100);

  return (
    <div className="flex flex-col gap-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200" data-component="TripperSettingsAccountCard">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {copy.eyebrow}
        </p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
          {copy.heading}
        </h2>
      </div>

      <div>
        <p className="text-sm font-medium text-ink">
          {copy.emailLabel}
        </p>
        <p className="mt-1 text-sm text-neutral-800">{email}</p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium text-ink">
            {copy.tierLabel}
          </p>
          <Badge
            kind="admin-set"
            label={copy.adminSet}
          />
        </div>
        <p className="text-sm font-semibold text-ink">
          {tierLabels[tierKey]}
        </p>
        <p className="mt-1 text-xs text-neutral-400">
          {tierDescriptions[tierKey]}
        </p>
        <div className="mt-3 flex gap-1">
          {TIER_ORDER.map((key, i) => (
            <div
              className={cn(
                "h-1.5 flex-1 rounded-full",
                i <= tierIndex ? "bg-primary" : "bg-gray-200",
              )}
              key={key}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="text-sm font-medium text-ink">
            {copy.commissionLabel}
          </p>
          <Badge
            kind="admin-set"
            label={copy.adminSet}
          />
        </div>
        <p className="font-barlow-condensed text-4xl font-bold leading-none text-ink">
          {commissionPct}%
        </p>
        <p className="mt-2 text-xs text-ink">{copy.commissionHelper}</p>
      </div>
    </div>
  );
}
