"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { LocalPriceApprox } from "@/components/common/LocalPriceApprox";
import { Check, ChevronDown } from "lucide-react";
import { localizeHref } from "@/lib/i18n/localizeHref";
import type {
  ExperienceCardCtaStyle,
  ExperienceCardDetail,
  Level,
} from "@/types/planner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import Img from "@/components/common/Img";
import Link from "@/components/common/LocalizedLink";
import { ExperienceCardName } from "@/components/by-type/shared/ExperienceCardName";
import { ExperienceCardTransport } from "@/components/by-type/shared/ExperienceCardTransport";
import { useDictionary, useLocale } from "@/hooks/useDictionary";

interface ExperienceCardProps {
  /** Custom text for the photo ribbon; overrides the featured "most chosen" ribbon. */
  badgeLabel?: string;
  ctaClassName?: string;
  /** When true, the CTA selects the level instead of linking to the journey. */
  ctaSelects?: boolean;
  /**
   * Journey embed: details and footnotes collapse behind a toggle, the card
   * takes only the height it needs, and a selected card's CTA reads
   * "Selected". The full card stays the default (/experiences pages).
   */
  compact?: boolean;
  featured?: boolean;
  /** Explicit destination for a standalone product; regular levels keep their default route. */
  href?: string;
  level: Level;
  /** When true, card click navigates to the CTA `href` instead of calling `onSelect`. */
  navigateOnCardClick?: boolean;
  onSelect?: (levelId: string) => void;
  selected?: boolean;
  /** When set (and `tripperBadge` is not), renders "BY RANDOMTRIP" — the level is still bookable at Randomtrip's base price. */
  showRandomtripBadge?: boolean;
  travelerType?: string;
  /** Tripper branding — when defined, renders "BY TRIPPER {name}" on this card. */
  tripperBadge?: { name: string; avatarUrl: string | null };
  /** Accepted for LevelCard parity; the card surface is always white per design. */
  variant?: "light" | "off-white";
  className?: string;
}

const CTA_VARIANT: Record<ExperienceCardCtaStyle, "default" | "feature"> = {
  feature: "feature",
  primary: "default",
};

const CTA_TEXT: Record<ExperienceCardCtaStyle, string> = {
  feature: "text-ink",
  primary: "text-white",
};

export function ExperienceCard({
  badgeLabel,
  ctaClassName,
  ctaSelects = false,
  compact = false,
  featured = false,
  href,
  level,
  navigateOnCardClick = false,
  onSelect,
  selected = false,
  showRandomtripBadge = false,
  travelerType,
  tripperBadge,
  className,
}: ExperienceCardProps) {
  const router = useRouter();
  const locale = useLocale();
  const tripperCopy = useDictionary((d) => d.journey.tripperBadge);
  const copy = useDictionary((d) => d.experienceCard);
  const card = level.card;
  const ribbon = badgeLabel ?? (featured ? tripperCopy.mostChosen : undefined);
  const ctaHref = localizeHref(
    locale,
    href ??
      (travelerType
        ? `/journey?travelType=${travelerType}&experience=${level.id}`
        : `/experiences/by-type/${level.id}`),
  );
  const selectsInPlace = ctaSelects && Boolean(onSelect);
  const ctaStyle = card?.ctaStyle ?? "primary";
  const ctaLabel = card?.ctaLabel ?? level.ctaLabel;
  const name = card?.name ?? level.name;
  const kicker = card?.kicker ?? level.subtitle;
  const description = card?.description ?? level.closingLine;
  const details: ExperienceCardDetail[] =
    card?.details ??
    level.features.map((feature) => ({
      label: feature.title,
      value: feature.description,
    }));
  const footnotes = card?.footnotes ?? [];
  // Only compact cards collapse their details; full cards always show them.
  const [detailsToggled, setDetailsToggled] = useState(false);
  const detailsOpen = !compact || detailsToggled;
  const detailsId = useId();
  const ctaClasses = cn(
    // CTAs stay on one line; labels are capped in the card data tests.
    "h-[46px] w-full whitespace-nowrap rounded-[3px] px-2.5 py-[3px] text-[15px] font-semibold leading-6 tracking-[1.5px]",
    CTA_TEXT[ctaStyle],
    // Narrow compact slides: smaller label so it stays on one line.
    compact && "h-11 text-[13px] tracking-[1px]",
    ctaClassName,
  );

  const handleClick = () => {
    if (navigateOnCardClick) {
      router.push(ctaHref);
      return;
    }
    onSelect?.(level.id);
  };

  return (
    <div
      className={cn(
        "@container relative flex h-full w-full max-w-84 flex-col overflow-hidden rounded-[7px] bg-white text-left transition-shadow duration-300",
        "shadow-[0_4px_23.9px_0_rgba(0,0,0,0.13)]",
        // Compact: own height, so opening one card's details doesn't
        // stretch its neighbours.
        compact ? "h-auto" : "min-h-155",
        (onSelect || navigateOnCardClick) &&
          "cursor-pointer hover:shadow-[0_6px_28px_0_rgba(0,0,0,0.2)]",
        className,
      )}
      data-component="ExperienceCard"
      data-selected={selected || undefined}
      onClick={navigateOnCardClick || onSelect ? handleClick : undefined}
    >
      {selected && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 rounded-[7px] border-4 border-primary"
        />
      )}
      {selected && (
        <div className="absolute right-2 top-2 z-30">
          <div
            aria-label={copy.selected}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary"
            role="img"
          >
            <Check aria-hidden className="h-5 w-5 text-white" strokeWidth={3} />
          </div>
        </div>
      )}
      {card ? (
        <div className="relative shrink-0">
          <div className="relative h-[135.5px] w-full overflow-hidden">
            <Img
              alt={card.photoAlt}
              className="absolute inset-0 h-full w-full object-cover"
              height={256}
              sizes="336px"
              src={card.photoSrc}
              style={{ objectPosition: card.photoPosition }}
              width={600}
            />
            <span className="absolute left-[14.5px] top-[13.5px] flex h-5.25 items-center whitespace-nowrap rounded-xs bg-ground px-3 text-xs font-semibold uppercase leading-none text-primary">
              {card.tag.split(" · ")[0]}
            </span>
          </div>
          {ribbon && (
            <span
              className="absolute right-5.25 top-31 z-10 flex h-5.25 min-w-24.25 items-center justify-center whitespace-nowrap rounded-xs bg-feature px-3 text-xs font-semibold uppercase leading-none text-ink"
              data-ribbon
            >
              {ribbon}
            </span>
          )}
        </div>
      ) : (
        ribbon && (
          <div data-ribbon>
            <Label className="px-[16.5px] pt-4" text={ribbon} />
          </div>
        )
      )}

      <div className="flex flex-1 flex-col px-[16.5px] pb-5.25 pt-[14.5px]">
        {(tripperBadge || showRandomtripBadge) && (
          <p className="mb-1.5 font-barlow-condensed text-[0.65rem] font-extrabold uppercase leading-tight text-neutral-600 @[280px]:text-xs">
            {tripperBadge
              ? `${tripperCopy.byTripper} ${tripperBadge.name}`
              : tripperCopy.byRandomtrip}
          </p>
        )}

        {/* Kicker + name on the left; the prices sit on the name's last line
            (bottom-aligned) with a divider exactly as tall as the prices, so
            two-line names don't stretch the divider. */}
        {/* Compact (narrow journey slides): the prices go under the name. */}
        <div
          className={cn(
            "flex gap-2.5",
            compact ? "flex-col items-start" : "items-end",
          )}
        >
          <div className="flex min-w-0 flex-col">
            <p className="mb-0.5 font-barlow text-xs leading-none text-neutral-600">
              {kicker}
            </p>
            <ExperienceCardName name={name} />
          </div>
          <div className="flex shrink-0 items-stretch gap-2.5">
            {compact ? null : <div className="w-px shrink-0 bg-primary" />}
            <div className="flex shrink-0 flex-col justify-center">
              {level.priceLabel ? (
                <span className="text-[10px] leading-none text-neutral-600">
                  {level.priceLabel}
                </span>
              ) : null}
              <span className="whitespace-nowrap font-barlow-condensed text-[22px] font-bold leading-6.5 text-primary">
                {`USD ${level.price}`}
              </span>
              <LocalPriceApprox
                className="text-xs leading-tight text-neutral-600"
                usd={level.price}
              />
              <span className="max-w-32 whitespace-pre-line text-xs leading-tight text-neutral-600">
                {level.priceFootnote || copy.perPerson}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3.25 text-sm leading-4.75 text-neutral-600">
          {description}
        </p>

        {compact ? (
          <button
            aria-controls={detailsId}
            aria-expanded={detailsOpen}
            className="mt-3 flex items-center gap-1 self-start text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
            onClick={(event) => {
              event.stopPropagation();
              setDetailsToggled((open) => !open);
            }}
            type="button"
          >
            {detailsOpen ? copy.hideDetails : copy.showDetails}
            <ChevronDown
              aria-hidden
              className={cn(
                "h-3.5 w-3.5 transition-transform",
                detailsOpen && "rotate-180",
              )}
            />
          </button>
        ) : null}

        <div hidden={!detailsOpen} id={detailsId}>
          <div className="mt-3.75 h-px bg-secondary-100" />

          <dl className="mt-3.75 grid grid-cols-[auto_1fr] items-start gap-x-0 gap-y-1.25 text-xs leading-3.5">
            {details.map((detail) => (
              <React.Fragment key={detail.label}>
                <dt className="font-normal leading-snug pr-2 text-primary whitespace-nowrap">
                  {detail.label}
                </dt>
                <dd className="min-w-0 font-semibold leading-snug text-neutral-600">
                  {detail.kind === "transport" && card?.transport ? (
                    <span className="flex flex-wrap items-center gap-x-1.75 gap-y-1">
                      <ExperienceCardTransport
                        label={detail.value}
                        modes={card.transport.modes}
                        optionalModes={card.transport.optionalModes}
                      />
                      {card.transportNote ? (
                        <span className="text-[10px] font-normal text-neutral-600">
                          {card.transportNote}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    detail.value
                  )}
                </dd>
              </React.Fragment>
            ))}
          </dl>

          {footnotes.length > 0 && (
            <div className="mt-3 space-y-1">
              {footnotes.map((note) => (
                <p
                  className="text-[10px] leading-snug text-neutral-500"
                  key={note}
                >
                  {note}
                </p>
              ))}
            </div>
          )}

        </div>

        <div className="mt-auto pt-4">
          {card?.availabilityNote ? (
            <p className="mb-1.5 text-xs leading-snug text-neutral-600">
              {card.availabilityNote}
            </p>
          ) : null}
          {selectsInPlace ? (
            <Button
              className={ctaClasses}
              onClick={(event) => {
                event.stopPropagation();
                onSelect?.(level.id);
              }}
              type="button"
              variant={CTA_VARIANT[ctaStyle]}
            >
              {compact && selected ? copy.selected : ctaLabel}
            </Button>
          ) : (
            <Button
              asChild
              className={ctaClasses}
              variant={CTA_VARIANT[ctaStyle]}
            >
              <Link
                href={ctaHref}
                onClick={(event) => event.stopPropagation()}
                scroll={href !== undefined || !navigateOnCardClick}
              >
                {ctaLabel}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
