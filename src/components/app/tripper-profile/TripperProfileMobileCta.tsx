import { ButtonV2 } from "@/components/ui/ButtonV2";
import { nameTemplate } from "@/lib/helpers/interpolateTemplate";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";

interface TripperProfileMobileCtaProps {
  copy: TripperPublicProfileDict["mobileCta"];
  casualName: string;
}

/** Mobile-only bar pinned to the bottom of the screen: a short line and the "start your trip" action. */
export function TripperProfileMobileCta({ copy, casualName }: TripperProfileMobileCtaProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-gray-200 bg-ground/95 px-5 py-3 backdrop-blur md:hidden"
      data-component="TripperProfileMobileCta"
    >
      <p className="min-w-0 max-w-[11rem] break-words text-[11px] leading-snug text-ink">{nameTemplate(copy.text, casualName)}</p>
      <ButtonV2 asChild className="shrink-0" size="sm">
        <a href="#journeys">{copy.cta}</a>
      </ButtonV2>
    </div>
  );
}
