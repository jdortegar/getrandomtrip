import Img from "@/components/common/Img";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileFramedImage, TripperProfileView } from "@/types/tripperProfile";

interface TripperProfileAboutProps {
  bio: TripperProfileView["bio"];
  collectionNumber?: string;
  copy: TripperPublicProfileDict["about"];
  name: string;
  portrait: TripperProfileFramedImage;
}

/** Notebook-framed portrait beside the bio, with the anecdote at the end, and the affinity tags. */
export function TripperProfileAbout({
  bio,
  collectionNumber,
  copy,
  name,
  portrait,
}: TripperProfileAboutProps) {
  const paragraphs = `${bio.body}\n\n${bio.more}`.split(/\n{2,}/).filter((paragraph) => paragraph.trim());

  return (
    <section
      aria-labelledby="tripper-about-title"
      className="rt-container scroll-mt-32 border-t border-gray-200 py-12 md:py-16"
      data-component="TripperProfileAbout"
      id={TRIPPER_PROFILE_ANCHORS.about}
    >
      <div className={cn("grid grid-cols-1 gap-10", "lg:grid-cols-[minmax(0,535fr)_minmax(0,633fr)] lg:gap-12")}>
        <figure className="rounded-3xl bg-secondary/25 p-4">
          <figcaption className="sr-only">
            {copy.notebookLabel}
            {collectionNumber ? ` / ${collectionNumber}` : null}
          </figcaption>
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-gray-300 lg:aspect-[16/15]">
            {portrait.url ? (
              <Img
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                sizes="(min-width: 1024px) 40vw, 100vw"
                src={portrait.url}
                style={framingStyle(portrait)}
                unoptimized={isLocalUrl(portrait.url)}
              />
            ) : null}
            {collectionNumber ? (
              <span aria-hidden className="absolute right-5 top-4 font-barlow-condensed text-6xl font-bold text-white/85">
                {collectionNumber}
              </span>
            ) : null}
            <span className="absolute inset-x-6 bottom-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
              {interpolateTemplate(copy.notebookCaption, { name })}
            </span>
          </div>
        </figure>

        <div className="flex flex-col">
          <p className="text-[10px] uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
          <h2
            className="mt-4 whitespace-pre-line font-barlow-condensed text-[34px] font-bold leading-[1.05] tracking-[-0.01em] text-ink md:text-[42px]"
            id="tripper-about-title"
          >
            {bio.title}
          </h2>
          {bio.lead ? <p className="mt-6 text-[22px] leading-[1.4] text-ink">{bio.lead}</p> : null}
          <div className="mt-6 flex flex-col gap-4 text-neutral-600">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </div>
          {bio.affinities.length ? (
            <ul aria-label={copy.affinitiesLabel} className="mt-6 flex flex-wrap gap-2">
              {bio.affinities.map((affinity) => (
                <li
                  className="rounded-[6px] border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium uppercase text-sky-700"
                  key={affinity}
                >
                  {affinity}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
