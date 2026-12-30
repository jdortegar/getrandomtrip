"use client";

import { useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { TripBoardReveal } from "@/components/app/dashboard/traveler/TripBoardReveal";
import { TripDestinationHero } from "@/components/app/dashboard/traveler/TripDestinationHero";
import { resolveBoardDestination } from "@/components/app/dashboard/traveler/tripDetailsHelpers";
import travelerStyles from "@/components/app/dashboard/traveler/traveler-trip-details.module.css";
import { Button } from "@/components/ui/Button";
import { DialogDescription, DialogTitle, Modal } from "@/components/ui/Modal";
import { NavbarChromeContext } from "@/context/NavbarChromeContext";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { buildRevealPreviewTrip } from "@/lib/admin/revealPreview";
import type { AdminTripRequest, AssignableExperience } from "@/lib/admin/types";
import type { MarketingDictionary } from "@/lib/types/dictionary";

interface RevealPreviewOverlayProps {
  copy: MarketingDictionary["adminTripEditModal"]["revealPreview"];
  experience: AssignableExperience;
  /** The admin's locale, used when the traveler has none saved. */
  locale: string;
  onClose: () => void;
  trip: AdminTripRequest;
}

/** Keeps the reveal from restyling the admin navbar behind the preview. */
const DETACHED_NAVBAR = { setNavbarBackgroundPrimary: () => {} };

/**
 * Full-screen run of the traveler's destination reveal, in the traveler's
 * language. Presentation only: it never marks the reveal as seen, saves the
 * selection or notifies anyone.
 */
export function RevealPreviewOverlay({
  copy,
  experience,
  locale,
  onClose,
  trip,
}: RevealPreviewOverlayProps) {
  // Bumped by "Play again": remounts the gate as a fresh run.
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);

  const revealLocale = (trip.user.locale || locale).startsWith("en")
    ? "en"
    : "es";
  const revealCopy = (revealLocale === "en" ? en : es).tripItinerary;
  const previewTrip = buildRevealPreviewTrip(trip, experience);
  const unsaved = experience.id !== trip.experienceId;

  function replay() {
    setDone(false);
    setRun((value) => value + 1);
  }

  return (
    <Modal
      className="top-0 left-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden rounded-none border-0 bg-ground p-0 sm:max-w-none"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
      showCloseButton={false}
    >
      {/* Left side only, above the reveal's fixed gate (z-60): the reveal's
          own skip button owns the top right corner. Icon-only on phones, so
          the two never overlap. */}
      <div
        className="absolute top-3 left-3 z-70 flex items-center gap-2 rounded-sm bg-white p-1 pr-3 text-left shadow-md"
        data-component="RevealPreviewOverlay"
      >
        <Button onClick={onClose} size="sm" type="button" variant="ghost">
          <X aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">{copy.close}</span>
        </Button>
        <div className="whitespace-nowrap">
          <DialogTitle className="text-sm text-ink">{copy.title}</DialogTitle>
          <DialogDescription
            className={unsaved ? "mt-0.5 text-xs text-neutral-600" : "sr-only"}
          >
            {unsaved ? copy.unsaved : copy.description}
          </DialogDescription>
        </div>
        {done && (
          <Button onClick={replay} size="sm" type="button" variant="ghost">
            <RotateCcw aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{copy.replay}</span>
          </Button>
        )}
      </div>

      {/* The ready screen is sized to sit under a 4rem navbar; the toolbar
          takes that strip here. */}
      <div className="h-full overflow-y-auto has-data-[phase=ready]:pt-16">
        <NavbarChromeContext.Provider value={DETACHED_NAVBAR}>
          <div className={travelerStyles.root} lang={revealLocale}>
            <TripBoardReveal
              copy={revealCopy.boardReveal}
              destination={resolveBoardDestination(
                previewTrip,
                revealCopy.hero.destinationFallback,
              )}
              focusCta={run > 0}
              key={run}
              locale={revealLocale}
              onComplete={() => setDone(true)}
              tripId={trip.id}
            >
              <TripDestinationHero
                copy={revealCopy.hero}
                onExplore={(event) => event.preventDefault()}
                trip={previewTrip}
              />
            </TripBoardReveal>
          </div>
        </NavbarChromeContext.Provider>
      </div>
    </Modal>
  );
}
