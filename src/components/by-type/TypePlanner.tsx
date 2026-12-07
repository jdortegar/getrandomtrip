"use client";

import { useState, type ReactNode } from "react";
import Section from "@/components/layout/Section";
import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import { ExperienceCard } from "@/components/by-type/shared/ExperienceCard";
import type { TypePlannerContent } from "@/types/planner";
import {
  normalizePriceLevelId,
  type TravelerTypeSlug,
} from "@/lib/data/traveler-types";

/**
 * Card width at every breakpoint (Figma's 300px + room for the "≈ local"
 * reference price beside long names); slides stretch so CTAs align.
 */
const EXPERIENCE_CARD_WIDTH = 336;
const EXPERIENCE_CARD_SLIDE =
  "self-stretch flex-[0_0_336px] sm:flex-[0_0_336px] @md:flex-[0_0_336px] @lg:flex-[0_0_336px]";
/**
 * Compact cards (journey step): half the step column, capped at the card's
 * 336px, so the 12px gutter matches the other journey carousels and a wide
 * column shows part of the next card instead of a wider gap.
 */
const COMPACT_CARD_SLIDE =
  "sm:flex-[0_0_min(336px,calc((100%_-_0.75rem)/2))]";

interface TypePlannerProps {
  /**
   * Badge signal only (curated journey) — level ids the tripper actually has
   * ACTIVE content for. `undefined` means no tripper context at all (no
   * badges anywhere); a defined list (possibly empty) badges each level
   * card "BY TRIPPER {name}" when included, "BY RANDOMTRIP" when not.
   * Nothing is ever hidden by this.
   */
  allowedLevelIds?: string[];
  compact?: boolean;
  /**
   * Journey step embed: compact cards (details behind a toggle, price under
   * the name) in slides sized to the step column. /experiences keeps the
   * full cards.
   */
  compactCards?: boolean;
  content: TypePlannerContent;
  /** Standalone marketing card; never participates in level selection or attribution. */
  leadingCard?: ReactNode;
  navigateOnCardClick?: boolean;
  onSelect?: (levelId: string) => void;
  selectedLevel?: string;
  type: TravelerTypeSlug;
  itemsPerView?: 2 | 3 | 4;
  cardClassName?: string;
  /** Tripper branding — when defined alongside `allowedLevelIds`, shown on each offered level card. */
  tripperBadge?: { name: string; avatarUrl: string | null };
}

export default function TypePlanner({
  allowedLevelIds,
  compact = false,
  compactCards = false,
  content,
  leadingCard,
  navigateOnCardClick = false,
  onSelect,
  selectedLevel: externalSelectedLevel,
  type,
  itemsPerView = 4,
  cardClassName,
  tripperBadge,
}: TypePlannerProps) {
  const [internalSelectedLevel, setInternalSelectedLevel] = useState<
    string | null
  >(null);

  const selectedLevel = externalSelectedLevel ?? internalSelectedLevel;

  // `allowedLevelIds` comes from raw Prisma `Experience.level` values
  // ("essenza", "explora", "atelier", ...); `level.id` is a `LevelSlug`
  // ("modo-explora", "atelier-getaway", ...) — both must normalize to the
  // same canonical `PriceLevelId` before comparing, or "explora"/"atelier"
  // would never match and always read as Randomtrip's even when the tripper
  // does offer them.
  const normalizedAllowedLevelIds = allowedLevelIds
    ? new Set(
        allowedLevelIds
          .map((id) => normalizePriceLevelId(id))
          .filter((id): id is NonNullable<typeof id> => id !== null),
      )
    : undefined;

  const handleLevelSelect = (levelId: string) => {
    setInternalSelectedLevel(levelId);
    onSelect?.(levelId);
  };

  const contentElement = (
    <div className="relative flex w-full flex-col">
      <EmblaCarousel
        // Compact cards (journey step): slides stay inside the step and size
        // to it (1 per view on phones, 2 from sm) instead of 336px cards
        // that run past the column.
        overflow={compactCards ? undefined : "both"}
        slideClassName={compactCards ? COMPACT_CARD_SLIDE : EXPERIENCE_CARD_SLIDE}
        slideWidth={compactCards ? undefined : EXPERIENCE_CARD_WIDTH}
        slidesPerView={itemsPerView}
      >
        {leadingCard && (
          <div className="h-full w-full min-w-0 pb-3 pt-4" key="leading-card">
            {leadingCard}
          </div>
        )}
        {content.levels.map((level, index) => {
          // Alternate by visual position without changing tier identity.
          const visualIndex = index + (leadingCard ? 1 : 0);
          const variant = visualIndex % 2 === 0 ? "light" : "off-white";
          // Featured state: exploraPlus or index 2
          const isFeatured = index === 2;

          const tripperContext = normalizedAllowedLevelIds !== undefined;
          const availableFromTripper =
            normalizedAllowedLevelIds?.has(normalizePriceLevelId(level.id)!) ??
            false;

          return (
            <div className="h-full w-full min-w-0 pb-3 pt-4" key={level.id}>
              <ExperienceCard
                compact={compactCards}
                ctaSelects={Boolean(onSelect) && !navigateOnCardClick}
                featured={isFeatured}
                level={level}
                navigateOnCardClick={navigateOnCardClick}
                onSelect={handleLevelSelect}
                selected={selectedLevel === level.id}
                showRandomtripBadge={tripperContext && !availableFromTripper}
                travelerType={type}
                tripperBadge={availableFromTripper ? tripperBadge : undefined}
                variant={variant}
                className={cardClassName}
              />
            </div>
          );
        })}
      </EmblaCarousel>

      {type === "paws" && (
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-600 italic">
            * Sujeto a disponibilidad y políticas pet-friendly de cada
            proveedor. Pueden aplicar requisitos (certificados sanitarios,
            vacunas, microchip, etc.).
          </p>
        </div>
      )}
    </div>
  );

  if (compact) {
    return contentElement;
  }

  return (
    <Section
      eyebrow={content.eyebrow}
      subtitle={content.subtitle}
      title={content.title}
      id="type-planner"
      fullWidth
      data-component="TypePlanner"
    >
      {contentElement}
    </Section>
  );
}
