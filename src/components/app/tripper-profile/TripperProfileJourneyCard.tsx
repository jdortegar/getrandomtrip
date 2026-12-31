import Link from "next/link";
import Img from "@/components/common/Img";
import { ReviewBadge } from "@/components/ReviewBadge";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";
import type { TripperProfileFramedImage } from "@/types/tripperProfile";

interface TripperProfileJourneyCardProps {
  authorLabel: string;
  authorName: string;
  cta: string;
  description: string;
  /** None on a type the site has not launched yet: the card is not a link. */
  href?: string;
  imageUrl: string;
  /** The Tripper's; none on a card signed by Randomtrip. */
  portrait?: TripperProfileFramedImage;
  product: string;
  /** Average of real reviews out of 5, e.g. "4.9"; no badge without it. */
  rating?: string;
  title: string;
}

/** Photo card that starts a journey of one travel type with this Tripper, or announces it without `href`. */
export function TripperProfileJourneyCard({
  authorLabel,
  authorName,
  cta,
  description,
  href,
  imageUrl,
  portrait,
  product,
  rating,
  title,
}: TripperProfileJourneyCardProps) {
  const className = cn(
    "group relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-2xl bg-deep-teal-dark p-6 text-white",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40",
  );
  const content = (
    <>
      {imageUrl ? (
        <Img
          alt=""
          className={cn(
            "absolute inset-0 h-full w-full object-cover",
            href && "transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none",
          )}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          src={imageUrl}
          unoptimized={isLocalUrl(imageUrl)}
        />
      ) : null}
      <span
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(rgba(8,46,48,0.65),transparent_30%,rgba(8,46,48,0.5)_55%,rgba(8,46,48,0.92))]"
      />
      <span className="relative pt-1 text-[11px] uppercase tracking-[0.17em]" data-part="product">
        {product}
      </span>
      {rating ? <ReviewBadge className="right-6 top-6 bg-white/25" rating={rating} /> : null}
      <span className="relative flex flex-col items-start">
        <span
          className="flex items-center gap-3 font-barlow-condensed font-bold uppercase leading-[1.05]"
          data-part="author"
        >
          {portrait?.url ? (
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-white/65">
              <Img
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                sizes="44px"
                src={portrait.url}
                style={framingStyle(portrait)}
                unoptimized={isLocalUrl(portrait.url)}
              />
            </span>
          ) : null}
          <span>
            <span className="block text-[13px]">{authorLabel}</span>
            <span className="block text-base leading-[1.05]">{authorName}</span>
          </span>
        </span>
        <span
          className="mt-3 font-barlow-condensed text-[40px] font-bold uppercase leading-[1.05] tracking-[-0.02em] xl:text-5xl"
          data-part="title"
        >
          {title}
        </span>
        <span className="mt-3 text-base" data-part="description">
          {description}
        </span>
        <span
          className={cn(
            "mt-10 rounded-[5px] border-2 px-5 py-[11px] text-[13px] font-semibold uppercase leading-[1.2] tracking-[1px]",
            href
              ? "border-white transition-colors group-hover:bg-white group-hover:text-primary"
              : "border-transparent bg-black/50",
          )}
          data-part="cta"
        >
          {cta}
        </span>
      </span>
    </>
  );

  return href ? (
    <Link className={className} data-component="TripperProfileJourneyCard" href={href}>
      {content}
    </Link>
  ) : (
    <div className={className} data-component="TripperProfileJourneyCard">
      {content}
    </div>
  );
}
