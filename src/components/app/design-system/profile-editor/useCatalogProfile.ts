"use client";

import { useState } from "react";
import { tripperProfileContentFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { useProfileFileIntake } from "@/hooks/useProfileFileIntake";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { ProfileStepProps } from "@/types/tripperProfile";

/** A sample profile that can be edited on the page; nothing is stored. */
export function useCatalogProfile(copy: TripperProfileEditorDict, locale: Locale): ProfileStepProps {
  const [content, onChange] = useState(() => tripperProfileContentFixture(locale));
  const onFile = useProfileFileIntake(copy.toasts);
  return { content, copy, locale, onChange, onFile, textLocale: locale };
}
