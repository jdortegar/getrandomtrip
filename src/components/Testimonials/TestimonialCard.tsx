"use client";

import { ArrowUpRight, Quote } from "lucide-react";
import CountryFlag from "@/components/common/CountryFlag";
import Img from "@/components/common/Img";
import { getInitial } from "@/lib/helpers/stringHelpers";
import { cn } from "@/lib/utils";
import type { TestimonialData, TestimonialsVariant } from "./types";

interface TestimonialCardProps {
  testimonial: TestimonialData;
  variant?: TestimonialsVariant;
  viewFullReviewLabel: string;
}

export function TestimonialCard({
  testimonial,
  variant = "default",
  viewFullReviewLabel,
}: TestimonialCardProps) {
  const { author, avatarUrl, country, countryCode, quote, reviewUrl } =
    testimonial;
  const isXsed = variant === "xsed";

  return (
    <figure
      className="flex h-full min-h-[280px] flex-col rounded-xl border border-gray-200 bg-white p-6 text-left"
      data-component="TestimonialCard"
      data-variant={variant}
    >
      <Quote
        aria-hidden
        className={cn("h-7 w-7 shrink-0", isXsed ? "text-xsed" : "text-feature")}
        fill="currentColor"
        strokeWidth={0}
      />

      <blockquote className="mt-4 flex-1">
        <p className="line-clamp-6 text-base leading-relaxed text-neutral-700">
          {quote}
        </p>
      </blockquote>

      {reviewUrl && (
        <a
          aria-label={`${viewFullReviewLabel} — ${author}`}
          className="mt-4 inline-flex items-center self-start gap-1 text-sm text-primary underline transition-colors hover:text-primary/80"
          href={reviewUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          {viewFullReviewLabel}
          <ArrowUpRight aria-hidden className="h-4 w-4" />
        </a>
      )}

      <figcaption className="mt-6 flex items-center gap-3 border-t border-gray-200 pt-5">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-semibold",
            isXsed ? "bg-xsed/15 text-ink" : "bg-secondary/35 text-primary",
          )}
        >
          {avatarUrl ? (
            <Img
              alt={author}
              className="h-full w-full object-cover"
              height={44}
              sizes="44px"
              src={avatarUrl}
              width={44}
            />
          ) : (
            <span aria-hidden>{getInitial(author)}</span>
          )}
        </span>

        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-barlow-condensed text-xl font-bold uppercase leading-none text-ink">
            {author}
          </span>
          {(country || countryCode) && (
            <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-neutral-500">
              <CountryFlag
                className="shrink-0"
                country={country}
                countryCode={countryCode}
                title={country}
              />
              {country}
            </span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
