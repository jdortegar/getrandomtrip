"use client";

import { Check, Clipboard, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import type { TripperDashboardDict } from "@/lib/types/dictionary";
import type { Locale } from "@/lib/i18n/config";
import { normalizeSlugInput, trimSlugInput } from "@/lib/tripper/slug";
import { pathForLocale } from "@/lib/i18n/pathForLocale";

interface TripperSettingsPublicUrlCardProps {
  /** False until a tripperSlug is actually persisted — mirrors the API's 400 guard. Must derive from the persisted profile, not from an unsaved form draft. */
  canToggleVisibility: boolean;
  copy: TripperDashboardDict["settingsProfile"]["publicUrl"];
  isActive: boolean;
  isEditing: boolean;
  locale: Locale;
  onIsActiveChange: (isActive: boolean) => void;
  onSlugChange: (slug: string) => void;
  /** The persisted URL; editing away from it shows the broken-links warning. */
  savedSlug: string;
  slug: string;
}

/** @deprecated Replaced by My Profile (`/dashboard/tripper/profile`). Do not add changes here. */
export function TripperSettingsPublicUrlCard({
  canToggleVisibility,
  copy,
  isActive,
  isEditing,
  locale,
  onIsActiveChange,
  onSlugChange,
  savedSlug,
  slug,
}: TripperSettingsPublicUrlCardProps) {
  const [copied, setCopied] = useState(false);
  const showChangeWarning =
    isEditing && savedSlug !== "" && trimSlugInput(slug) !== savedSlug;
  const publicPath = pathForLocale(locale, `/trippers/${slug}`);

  async function handleCopy() {
    const url = `${window.location.origin}${publicPath}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard access denied — silently ignore, button stays clickable
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200" data-component="TripperSettingsPublicUrlCard">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {copy.eyebrow}
        </p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
          {copy.heading}
        </h2>
      </div>

      <div className="flex flex-col gap-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
        <span className="truncate font-mono text-[11px] text-neutral-400">
          {copy.domainPrefix}
        </span>
        {isEditing ? (
          <input
            className="min-w-0 flex-1 bg-transparent text-lg font-bold text-primary outline-none"
            onChange={(e) => onSlugChange(normalizeSlugInput(e.target.value))}
            placeholder={copy.slugPlaceholder}
            type="text"
            value={slug}
          />
        ) : (
          <span className="truncate text-lg font-bold text-primary">
            {slug}
          </span>
        )}
      </div>

      {showChangeWarning && (
        <p className="text-sm font-medium text-amber-800" role="status">
          {copy.changeWarning}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={handleCopy}
          size="sm"
          type="button"
          variant="secondary"
        >
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Clipboard className="h-4 w-4" />
          )}
          {copied ? copy.copied : copy.copyLink}
        </Button>
        <Button asChild className="h-11 w-11" size="icon" variant="secondary">
          <Link href={publicPath} title={copy.openLink}>
            <ExternalLink className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-ink">
            {copy.visibilityLabel}
          </span>
          {!canToggleVisibility && (
            <span className="text-xs text-gray-400">
              {copy.visibilityDisabledHint}
            </span>
          )}
        </div>
        <Switch
          checked={isActive}
          disabled={!canToggleVisibility}
          id="tripper-visibility-toggle"
          onCheckedChange={onIsActiveChange}
        />
      </div>
    </div>
  );
}
