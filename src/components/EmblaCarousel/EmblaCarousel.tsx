import React, { useEffect, useMemo, useRef } from "react";
import { EmblaOptionsType } from "embla-carousel";
import WheelGestures from "embla-carousel-wheel-gestures";
import useEmblaCarousel from "embla-carousel-react";
import {
  NextButton,
  PrevButton,
  usePrevNextButtons,
} from "./EmblaCarouselArrowButtons";
import { DotButton, useDotButton } from "./EmblaCarouselDotButton";
import { useCarouselCapacity } from "@/hooks/useCarouselCapacity";
import { useLocale } from "@/hooks/useDictionary";
import { cn } from "@/lib/utils";

type OverflowSide = "left" | "right" | "both";

const LABELS: Record<string, { goTo: string; next: string; previous: string }> = {
  en: { goTo: "Go to slide", next: "Next slide", previous: "Previous slide" },
  es: { goTo: "Ir a la tarjeta", next: "Siguiente", previous: "Anterior" },
};

type EmblaCarouselProps = {
  accentColor?: string;
  /** Keep the left edge clipped; a full-width ancestor must clip rightward overflow. */
  bleedRight?: boolean;
  children: React.ReactNode;
  /** Fires when the carousel moves to another slide, e.g. to stop a player that scrolled away. */
  onSlideChange?: () => void;
  options?: EmblaOptionsType;
  overflow?: OverflowSide;
  slideClassName?: string;
  /** Fixed slide width in px (set together with a matching `slideClassName`); drives the fits-without-scrolling check. */
  slideWidth?: number;
  slidesPerView?: 2 | 3 | 4;
  arrowsClassName?: string;
  /** Where the row sits when every slide fits without scrolling. */
  staticAlign?: "center" | "start";
  wrapperClassName?: string;
};

const EMBLA_OPTIONS: EmblaOptionsType = {
  align: "start",
  // Stop once the last slide is fully visible instead of scrolling it to the start.
  containScroll: "trimSnaps",
};

const EmblaCarousel = ({
  accentColor,
  bleedRight = false,
  children,
  onSlideChange,
  options,
  overflow,
  slideClassName,
  slideWidth,
  slidesPerView = 3,
  staticAlign = "center",
  arrowsClassName,
  wrapperClassName,
}: EmblaCarouselProps) => {
  const locale = useLocale();
  const labels = LABELS[locale.slice(0, 2)] ?? LABELS.es;
  const slides = React.Children.toArray(children);
  // When every slide already fits in view there's nothing to scroll — Embla's
  // own "center" align only centers the current snap's slide, not the group
  // as a whole, and its inline transform on this same node fights plain CSS
  // centering. Skip attaching the ref so Embla never mounts/translates it,
  // and let flexbox center the row instead.
  // Slide widths are responsive, so "fits" depends on the measured width;
  // until measured, fall back to the count-based guess (no desktop flash).
  const containerRef = useRef<HTMLDivElement>(null);
  const capacity = useCarouselCapacity(containerRef, slidesPerView, slideWidth);
  const isStatic = slides.length <= (capacity ?? slidesPerView);
  const wheelGestures = useMemo(() => WheelGestures(), []);
  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      ...EMBLA_OPTIONS,
      align: slides.length < slidesPerView ? "center" : "start",
      ...options,
    },
    [wheelGestures],
  );

  useEffect(() => {
    if (!emblaApi || !onSlideChange) return;
    emblaApi.on("select", onSlideChange);
    return () => {
      emblaApi.off("select", onSlideChange);
    };
  }, [emblaApi, onSlideChange]);

  const { selectedIndex, scrollSnaps, onDotButtonClick } =
    useDotButton(emblaApi);
  const {
    nextBtnDisabled,
    onNextButtonClick,
    onPrevButtonClick,
    prevBtnDisabled,
  } = usePrevNextButtons(emblaApi);

  const accentStyle = accentColor
    ? { backgroundColor: accentColor }
    : undefined;

  const arrows = (!prevBtnDisabled || !nextBtnDisabled) && (
    <div className="flex items-center justify-end gap-2.5 mb-6">
      <PrevButton
        aria-label={labels.previous}
        disabled={prevBtnDisabled}
        onClick={onPrevButtonClick}
        style={accentStyle}
      />
      <NextButton
        aria-label={labels.next}
        disabled={nextBtnDisabled}
        onClick={onNextButtonClick}
        style={accentStyle}
      />
    </div>
  );

  const dots = scrollSnaps.length > 1 && (
    <div className="mt-7 flex items-center justify-center gap-2">
      {scrollSnaps.map((_, i) => (
        <DotButton
          key={i}
          aria-label={`${labels.goTo} ${i + 1}`}
          index={i}
          selected={i === selectedIndex}
          className={cn(
            "h-2 rounded-full transition-all",
            i === selectedIndex
              ? cn("w-8", !accentColor && "bg-primary")
              : cn("w-2", !accentColor && "bg-primary/30 hover:bg-primary/50"),
          )}
          style={
            accentColor
              ? {
                  backgroundColor: accentColor,
                  opacity: i === selectedIndex ? 1 : 0.3,
                }
              : undefined
          }
          onClick={() => onDotButtonClick(i)}
          type="button"
        />
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        "@container mx-auto w-full",
        bleedRight
          ? "overflow-visible [clip-path:inset(-100vh_-100vw_-100vh_0)]"
          : "overflow-x-clip",
      )}
      data-component="EmblaCarousel"
    >
      {arrows && (
        <div className={cn("rt-container mb-6", arrowsClassName)}>{arrows}</div>
      )}

      <div>
        <div
          ref={isStatic ? undefined : emblaRef}
          data-carousel-viewport
          className={cn(
            "w-full",
            {
              "overflow-visible container mx-auto w-full pl-4 sm:pl-6 lg:pl-8":
                overflow === "right",
              "overflow-visible container mx-auto w-full pr-4 sm:pr-6 lg:pr-8":
                overflow === "left",
              "overflow-visible rt-container": overflow === "both",
              "overflow-hidden": overflow === undefined,
            },
            wrapperClassName,
          )}
        >
          <div
            className={cn(
              "flex min-w-0 w-full touch-[pan-y_pinch-zoom] items-start gap-3",
              { "justify-center": isStatic && staticAlign === "center" },
            )}
          >
            {slides.map((child, index) => (
              <div
                key={index}
                className={cn(
                  "min-w-0 shrink-0 flex-[0_0_80%] sm:flex-[0_0_calc((100%_-_0.75rem)/2)]",
                  // The gap-3 gutters come out of the slide widths so a full
                  // page fits exactly: otherwise the row overflows by the
                  // gutters and the last snap adds a near-duplicate dot.
                  {
                    "@md:flex-[0_0_calc((100%_-_1.5rem)/3)]":
                      slidesPerView === 3,
                    "@md:flex-[0_0_calc((100%_-_1.5rem)/3)] @lg:flex-[0_0_calc((100%_-_2.25rem)/4)]":
                      slidesPerView === 4,
                  },
                  slideClassName,
                )}
              >
                {child}
              </div>
            ))}
          </div>
        </div>
      </div>

      {dots && <div className="container mx-auto px-4 md:px-20">{dots}</div>}
    </div>
  );
};

export default EmblaCarousel;
