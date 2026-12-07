"use client";

import React from "react";
import TravelerTypeCard from "@/components/TravelerTypeCard";
import { slugify } from "@/lib/slugify";
import { TRAVELER_TYPE_RATINGS } from "@/lib/constants/traveler-type-ratings";
import {
  cardDataToCardItem,
  filterCarouselCards,
  getCarouselCardOptions,
  resolveCarouselCardHref,
} from "@/lib/utils/experiencesData";
import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import { motion } from "framer-motion";
import {
  PREVIEW_TRAVELER_TYPES,
  type TravelerTypeSlug,
} from "@/lib/data/traveler-types";
import { useDictionary, useLocale } from "@/hooks/useDictionary";

interface TravelerTypesCarouselProps {
  availableTypes?: string[];
  localizedTravelerTypes?: Array<{
    description: string;
    key: string;
    title: string;
  }>;
  onSelect?: (slug: TravelerTypeSlug) => void;
  selectedTravelType?: TravelerTypeSlug;
  /** When defined (curated journey), renders a "BY TRIPPER [NAME]" badge on each card. */
  tripperBadge?: { name: string; avatarUrl: string | null };
  tripperMode?: boolean;
  tripperSlug?: string;
  overflow?: "both" | "left" | "right" | undefined;
  /** When true, the card content is wrapped to the top of the card. */
  wrapped?: boolean;
}

export function TravelerTypesCarousel({
  availableTypes,
  localizedTravelerTypes,
  onSelect,
  selectedTravelType,
  tripperBadge,
  tripperMode = false,
  tripperSlug,
  overflow = "both",
  wrapped = false,
}: TravelerTypesCarouselProps) {
  const locale = useLocale();
  const comingSoonLabel = useDictionary((d) => d.profile.comingSoon);
  const byTripperLabel = useDictionary((d) => d.journey.tripperBadge.byTripper);
  const randomtripBadgeLabel = useDictionary(
    (d) => d.journey.tripperBadge.byRandomtrip,
  );

  const cards = getCarouselCardOptions(locale, {
    localizedTravelerTypes,
  });

  const tripperContext = tripperMode || Boolean(tripperSlug);
  const typesToShow = filterCarouselCards(cards, {
    availableTypes,
    tripperContext,
  });

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.6 }}
      viewport={{ once: true }}
      whileInView={{ opacity: 1, y: 0 }} data-component="TravelerTypesCarousel"
    >
      <EmblaCarousel slidesPerView={4} overflow={overflow}>
        {typesToShow.map((type, index) => {
          const slug = type.key.toLowerCase() as TravelerTypeSlug;
          const isComingSoon = PREVIEW_TRAVELER_TYPES.includes(slug);
          return (
            <TravelerTypeCard
              key={type.key}
              fill
              priority={index === 0}
              className="aspect-3/4"
              comingSoonLabel={isComingSoon ? comingSoonLabel : undefined}
              href={resolveCarouselCardHref(slugify(type.key), {
                isComingSoon,
                availableFromTripper: type.availableFromTripper,
                tripperSlug,
              })}
              item={cardDataToCardItem(type)}
              rating={TRAVELER_TYPE_RATINGS[slug]}
              onClick={
                onSelect && !isComingSoon ? () => onSelect(slug) : undefined
              }
              selected={selectedTravelType === slug}
              byTripperLabel={byTripperLabel}
              tripperBadge={type.availableFromTripper ? tripperBadge : undefined}
              randomtripBadgeLabel={
                tripperContext && !type.availableFromTripper
                  ? randomtripBadgeLabel
                  : undefined
              }
              wrapped={wrapped}
            />
          );
        })}
      </EmblaCarousel>
    </motion.div>
  );
}
