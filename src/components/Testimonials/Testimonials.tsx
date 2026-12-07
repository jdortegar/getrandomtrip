"use client";

import EmblaCarousel from "@/components/EmblaCarousel/EmblaCarousel";
import Section from "@/components/layout/Section";
import { TestimonialCard } from "./TestimonialCard";
import type { TestimonialData, TestimonialsVariant } from "./types";
import { useDictionary } from "@/hooks/useDictionary";

export type {
  TestimonialData,
  TestimonialsContent,
  TestimonialsVariant,
} from "./types";

/** CSS value for the Section eyebrow and carousel controls, which take a color string. */
const XSED_ACCENT = "var(--color-xsed)";

interface TestimonialsProps {
  eyebrow?: string;
  subtitle?: string;
  title?: string;
  viewFullReviewLabel?: string;
  testimonials: TestimonialData[];
  variant?: TestimonialsVariant;
}

export default function Testimonials({
  eyebrow,
  subtitle,
  title,
  viewFullReviewLabel,
  testimonials,
  variant = "default",
}: TestimonialsProps) {
  const dict = useDictionary((d) => d.home.testimonials);

  // No real, DB-backed reviews to show — hide the whole section instead of
  // rendering an empty heading or falling back to placeholder content.
  if (!testimonials || testimonials.length === 0) return null;

  const accentColor = variant === "xsed" ? XSED_ACCENT : undefined;
  const resolvedViewFullReviewLabel =
    viewFullReviewLabel ?? dict.viewFullReviewLabel;

  return (
    <Section
      className="min-h-[60vh]"
      data-component="Testimonials"
      eyebrow={eyebrow ?? dict.eyebrow}
      eyebrowColor={accentColor}
      fullWidth
      subtitle={subtitle ?? dict.subtitle}
      title={title ?? dict.title}
    >
      <EmblaCarousel
        accentColor={accentColor}
        overflow="both"
        slidesPerView={3}
      >
        {testimonials.slice(0, 9).map((testimonial, index) => (
          <TestimonialCard
            key={`${testimonial.author}-${index}`}
            testimonial={testimonial}
            variant={variant}
            viewFullReviewLabel={resolvedViewFullReviewLabel}
          />
        ))}
      </EmblaCarousel>
    </Section>
  );
}
