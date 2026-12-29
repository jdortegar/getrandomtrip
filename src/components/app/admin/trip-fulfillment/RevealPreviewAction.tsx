"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import type { AdminTripRequest, AssignableExperience } from "@/lib/admin/types";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import { RevealPreviewOverlay } from "./RevealPreviewOverlay";
import styles from "./fulfillment.module.css";

interface RevealPreviewActionProps {
  copy: MarketingDictionary["adminTripEditModal"]["revealPreview"];
  /** The experience currently selected, saved or not; null when none is. */
  experience: AssignableExperience | null;
  /** The admin's locale, used when the traveler has none saved. */
  locale: string;
  trip: AdminTripRequest;
}

/** Opens the traveler's destination reveal for the selected experience. */
export function RevealPreviewAction({
  copy,
  experience,
  locale,
  trip,
}: RevealPreviewActionProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        className={`${styles.btn} ${styles.btnSecondary}`}
        data-component="RevealPreviewAction"
        disabled={!experience}
        onClick={() => setOpen(true)}
        type="button"
      >
        <Play aria-hidden="true" />
        {copy.action}
      </button>
      {open && experience && (
        <RevealPreviewOverlay
          copy={copy}
          experience={experience}
          locale={locale}
          onClose={() => setOpen(false)}
          trip={trip}
        />
      )}
    </>
  );
}
