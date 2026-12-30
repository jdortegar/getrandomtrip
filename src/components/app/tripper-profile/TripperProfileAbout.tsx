import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import Img from "@/components/common/Img";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileFramedImage, TripperProfileView } from "@/types/tripperProfile";

interface TripperProfileAboutProps {
  bio: TripperProfileView["bio"];
  copy: TripperPublicProfileDict["about"];
  name: string;
  portrait: TripperProfileFramedImage;
}

/** Portrait with the affinities over it, beside the bio with the anecdote at the end. */
export function TripperProfileAbout({ bio, copy, name, portrait }: TripperProfileAboutProps) {
  const eyebrow = interpolateTemplate(copy.eyebrow, { name });
  const paragraphs = `${bio.body}\n\n${bio.more}`.split(/\n{2,}/).filter((paragraph) => paragraph.trim());

  return (
    <section
      aria-labelledby="tripper-about-title"
      className="rt-container scroll-mt-32 py-12 md:py-16"
      data-component="TripperProfileAbout"
      id={TRIPPER_PROFILE_ANCHORS.about}
    >
      <div
        className={cn(
          "grid grid-cols-1 gap-7",
          "lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-center lg:gap-16",
        )}
      >
        <div
          className={cn("relative aspect-[5/4] overflow-hidden rounded-2xl bg-gray-300", "lg:aspect-[64/45]")}
          data-slot="portrait"
        >
          {portrait.url ? (
            <Img
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              sizes="(min-width: 1024px) 50vw, 100vw"
              src={portrait.url}
              style={framingStyle(portrait)}
              unoptimized={isLocalUrl(portrait.url)}
            />
          ) : null}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-transparent to-black/60" />
          {bio.affinities.length ? (
            <ul
              aria-label={copy.affinitiesLabel}
              className={cn("absolute inset-x-3.5 bottom-4 flex flex-wrap gap-2", "sm:inset-x-8 sm:bottom-8")}
            >
              {bio.affinities.map((affinity) => (
                <li
                  className="rounded-full bg-black/65 px-3 py-2 text-[11px] uppercase leading-[1.2] text-white"
                  key={affinity}
                >
                  {affinity}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          {bio.title ? <TripperProfileEyebrow>{eyebrow}</TripperProfileEyebrow> : null}
          <h2
            className="mt-3 font-barlow-condensed text-[34px] font-bold leading-[1.05] tracking-[-0.01em] text-ink md:text-[42px]"
            id="tripper-about-title"
          >
            {bio.title || eyebrow}
          </h2>
          {bio.lead ? <p className="mt-[22px] text-lg leading-[1.4] text-ink md:text-xl">{bio.lead}</p> : null}
          <div className="mt-[18px] flex flex-col gap-4 leading-[1.55] text-neutral-600">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
