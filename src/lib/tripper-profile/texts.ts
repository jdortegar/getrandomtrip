import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { Locale } from "@/lib/i18n/config";
import type { AffinityNames } from "@/lib/tripper-profile/edit";
import type { ProfileViewLabels } from "@/lib/tripper-profile/view";
import type { TripperProfileEditorDict, TripperPublicProfileDict } from "@/lib/types/dictionary";

interface ProfileTexts {
  publicCopy: TripperPublicProfileDict;
  typeCopy: TripperProfileEditorDict["travelerTypes"]["types"];
  viewLabels: ProfileViewLabels;
}

function textsOf(dict: typeof en): ProfileTexts {
  return {
    publicCopy: dict.tripperPublicProfile,
    typeCopy: dict.tripperProfileEditor.travelerTypes.types,
    viewLabels: {
      affinities: dict.tripperProfileEditor.perspective.affinityOptions,
      archetypes: dict.tripperProfileReview.archetypes,
      coverAlt: dict.tripperPublicProfile.hero.coverAlt,
    },
  };
}

/** Both languages, because the preview follows the language being edited, not the page. */
export const PROFILE_TEXTS: Record<Locale, ProfileTexts> = { en: textsOf(en), es: textsOf(es) };

export const AFFINITY_NAMES: AffinityNames = {
  en: PROFILE_TEXTS.en.viewLabels.affinities,
  es: PROFILE_TEXTS.es.viewLabels.affinities,
};
