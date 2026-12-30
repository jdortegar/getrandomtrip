import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import Img from "@/components/common/Img";
import { Button } from "@/components/ui/Button";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { countryLabel } from "@/lib/geo/countryOptions";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileView } from "@/types/tripperProfile";

interface TripperProfileHeroProps {
  /** Editorial collection number, e.g. "014"; the label is hidden without it. */
  collectionNumber?: string;
  copy: TripperPublicProfileDict["hero"];
  /** False when the page has no "about" section to go to. */
  hasAbout?: boolean;
  identity: TripperProfileView["identity"];
  locale: string;
}

/** Name, residence, intro line and CTA beside the cover photo, which carries the archetype and the portrait card. */
export function TripperProfileHero({ collectionNumber, copy, hasAbout = true, identity, locale }: TripperProfileHeroProps) {
  const location = [identity.city, identity.countryCode ? countryLabel(identity.countryCode, locale) : ""]
    .filter(Boolean)
    .join(", ");
  const [firstWord, ...rest] = identity.name.trim().split(/\s+/);

  return (
    <section
      aria-labelledby="tripper-profile-name"
      className={cn("rt-container grid grid-cols-1 gap-12 pb-12 pt-8", "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center")}
      data-component="TripperProfileHero"
    >
      <div className="flex flex-col items-start">
        <TripperProfileEyebrow className="flex items-center gap-3">
          <span aria-hidden className="h-px w-6 bg-ink" />
          {copy.eyebrow}
          {collectionNumber ? ` · ${interpolateTemplate(copy.collection, { number: collectionNumber })}` : null}
        </TripperProfileEyebrow>
        <h1
          className="mt-8 font-barlow-condensed text-[76px] font-bold uppercase leading-[0.88] tracking-[-0.025em] text-ink md:text-[88px] md:leading-[0.9]"
          id="tripper-profile-name"
        >
          {firstWord}
          <br />
          {rest.length ? `${rest.join(" ")}.` : null}
        </h1>
        {location ? (
          <p className="mt-6 text-sm text-ink" suppressHydrationWarning>
            {location}
          </p>
        ) : null}
        {identity.headline ? (
          <p className="mt-6 max-w-md whitespace-pre-line text-lg leading-normal text-ink">{identity.headline}</p>
        ) : null}
        <Button asChild className="mt-6 min-h-12 px-[18px] text-xs">
          <a href={`#${TRIPPER_PROFILE_ANCHORS.journeys}`}>{copy.cta}</a>
        </Button>
        {hasAbout ? (
          <a
            className="group mt-2 flex min-h-11 items-center text-[13px] text-ink transition-colors hover:text-primary"
            href={`#${TRIPPER_PROFILE_ANCHORS.about}`}
          >
            <span className="border-b border-ink pb-1 transition-colors group-hover:border-primary">{copy.aboutLink}</span>
          </a>
        ) : null}
      </div>

      <div className="relative pb-8 lg:pb-0">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-gray-300 lg:aspect-[67/51]" data-slot="cover">
          {identity.cover.url ? (
            <Img
              alt={identity.coverAlt}
              className="absolute inset-0 h-full w-full object-cover"
              priority
              sizes="(min-width: 1024px) 60vw, 100vw"
              src={identity.cover.url}
              style={framingStyle(identity.cover)}
              unoptimized={isLocalUrl(identity.cover.url)}
            />
          ) : null}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50" />
          {identity.archetype ? (
            <p
              className={cn(
                "absolute bottom-6 left-6 max-w-[calc(100%-200px)] whitespace-pre-line break-words text-shadow-lg",
                "font-barlow-condensed text-[22px] font-bold uppercase leading-[1.08] tracking-[0.05em] text-white",
                "sm:text-2xl",
              )}
            >
              {identity.archetype.replace(/\s+/, "\n")}
            </p>
          ) : null}
        </div>
        {identity.portrait.url ? (
          <figure className="absolute -bottom-2 right-6 w-32 rounded-xl bg-white p-2 shadow-lg sm:w-36 lg:-bottom-6">
            <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-gray-200">
              <Img
                alt={interpolateTemplate(copy.portraitAlt, { name: identity.name })}
                className="absolute inset-0 h-full w-full object-cover"
                sizes="144px"
                src={identity.portrait.url}
                style={framingStyle(identity.portrait)}
                unoptimized={isLocalUrl(identity.portrait.url)}
              />
            </div>
          </figure>
        ) : null}
      </div>
    </section>
  );
}
