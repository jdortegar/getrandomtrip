import { Fragment } from "react";
import { TripperProfileEyebrow } from "@/components/app/tripper-profile/TripperProfileEyebrow";
import { TripperProfileStripIcon } from "@/components/app/tripper-profile/TripperProfileStripIcon";
import { TRIPPER_PROFILE_ANCHORS } from "@/components/app/tripper-profile/TripperProfileSubnav";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";

interface TripperProfileExpertiseStripProps {
  copy: TripperPublicProfileDict["strip"];
  firstName: string;
  /** False when the page has no map to go to. */
  hasAtlas?: boolean;
  /** Localized labels of the enabled traveler types, e.g. ["Solo", "Pareja"]. */
  typeLabels: string[];
}

const ITEM_CLASS = cn("flex items-start gap-3 border-t border-gray-200 pt-5", "md:gap-5 md:border-0 md:pt-0");
const TEXT_CLASS = "mt-2 text-[15px] leading-[1.45] text-neutral-600";
const TITLE_CLASS = cn(
  "font-barlow-condensed text-[25px] font-bold uppercase leading-[1.08] text-deep-teal-dark",
  "lg:text-[30px]",
);

/** Under the hero: the travel types, who stands behind the trip, and the way to the map. */
export function TripperProfileExpertiseStrip({ copy, firstName, hasAtlas = true, typeLabels }: TripperProfileExpertiseStripProps) {
  return (
    <div className="rt-container" data-component="TripperProfileExpertiseStrip">
      <div
        className={cn(
          "grid grid-cols-1 gap-6 border-y border-gray-200 py-6",
          hasAtlas ? "md:grid-cols-3" : "md:grid-cols-2",
          "md:items-center md:gap-8 md:py-8",
          "lg:gap-11",
        )}
      >
        <div>
          <TripperProfileEyebrow>{copy.label}</TripperProfileEyebrow>
          <p className={cn(TITLE_CLASS, "mt-2.5")}>
            {typeLabels.map((label, index) => (
              <Fragment key={label}>
                <span className="whitespace-nowrap">{index < typeLabels.length - 1 ? `${label} ·` : label}</span>{" "}
              </Fragment>
            ))}
          </p>
        </div>
        <div className={ITEM_CLASS}>
          <TripperProfileStripIcon name="support" />
          <div>
            <h2 className={TITLE_CLASS}>{copy.promiseTitle}</h2>
            <p className={TEXT_CLASS}>{interpolateTemplate(copy.promise, { name: firstName })}</p>
          </div>
        </div>
        {hasAtlas ? (
          <a
            className={cn(
              ITEM_CLASS,
              "group rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4",
            )}
            href={`#${TRIPPER_PROFILE_ANCHORS.atlas}`}
          >
            <TripperProfileStripIcon name="map" />
            <div>
              <h2 className={cn(TITLE_CLASS, "transition-colors group-hover:text-primary")}>{copy.atlasLink}</h2>
              <p className={TEXT_CLASS}>{copy.atlasText}</p>
            </div>
          </a>
        ) : null}
      </div>
    </div>
  );
}
