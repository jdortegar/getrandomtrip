"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import { TRAVELER_TYPE_SLUGS } from "@/lib/data/traveler-types";
import type { Locale } from "@/lib/i18n/config";
import { PROFILE_TEXTS } from "@/lib/tripper-profile/texts";
import { toProfileView } from "@/lib/tripper-profile/view";
import type { TripperProfileStepId, TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileContent } from "@/types/tripperProfile";

interface ProfilePreviewFrameProps {
  className?: string;
  content: TripperProfileContent;
  editorialStories: TripperProfileStoryOption[];
  /** Language the profile is shown in. */
  locale: Locale;
  /** Scrolls to the part of the profile this step fills. */
  step?: TripperProfileStepId;
  stories: TripperProfileStoryOption[];
  style?: React.CSSProperties;
  title: string;
}

const SECTION_BY_STEP: Partial<Record<TripperProfileStepId, string>> = {
  atlas: "tripper-atlas-title",
  media: "tripper-media-title",
  perspective: "tripper-about-title",
  stories: "tripper-stories-title",
  travelerTypes: "tripper-journeys-title",
};
/** Room left above a section, in pixels of the previewed page. */
const SECTION_OFFSET = 150;
/** On the site the profile's bar sits below the main header, which the frame does not have. */
const FRAME_STYLES = "[data-component=TripperProfileSubnav] { top: 0 !important; }";

const NO_HREFS = Object.fromEntries(TRAVELER_TYPE_SLUGS.map((type) => [type, "#"])) as Record<
  TripperProfileTravelerType,
  string
>;

/** The frame starts empty: it takes the page's styles so the profile looks the same. */
function copyStyles(target: Document) {
  target.documentElement.className = document.documentElement.className;
  target.documentElement.lang = document.documentElement.lang;
  target.body.className = document.body.className;
  const extra = target.createElement("style");
  extra.textContent = FRAME_STYLES;
  target.head.replaceChildren(
    ...[...document.querySelectorAll('link[rel="stylesheet"], style')].map((node) => node.cloneNode(true)),
    extra,
  );
}

/** Links must not leave the editor: they would lose what is not saved. */
function keepInside(event: MouseEvent) {
  const link = (event.target as Element).closest?.("a");
  if (!link) return;
  event.preventDefault();
  event.stopPropagation();
  const hash = link.getAttribute("href")?.split("#")[1];
  if (hash) link.ownerDocument.getElementById(hash)?.scrollIntoView({ behavior: "smooth" });
}

/**
 * The public profile built from the draft. It lives in its own frame so that
 * it responds to the frame's width, not to the editor's.
 */
export function ProfilePreviewFrame({
  className,
  content,
  editorialStories,
  locale,
  step,
  stories,
  style,
  title,
}: ProfilePreviewFrameProps) {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const { publicCopy, typeCopy, viewLabels } = PROFILE_TEXTS[locale];
  const view = useMemo(() => toProfileView(content, locale, viewLabels), [content, locale, viewLabels]);

  useEffect(() => {
    if (!frame) return;
    // Some browsers replace the empty document once it loads, so it is prepared again.
    function prepare() {
      const target = frame?.contentDocument;
      if (!target) return;
      copyStyles(target);
      setBody(target.body);
    }
    prepare();
    frame.addEventListener("load", prepare);
    return () => frame.removeEventListener("load", prepare);
  }, [frame]);

  useEffect(() => {
    const page = body?.ownerDocument.defaultView;
    if (!page || !step) return;
    const id = SECTION_BY_STEP[step];
    const section = id ? page.document.getElementById(id) : null;
    // A section that is still empty is not on the page: stay where it was.
    if (id && !section) return;
    const top = section ? section.getBoundingClientRect().top + page.scrollY - SECTION_OFFSET : 0;
    page.scrollTo({ behavior: "smooth", top });
  }, [body, step]);

  return (
    <>
      <iframe className={className} data-component="ProfilePreviewFrame" ref={setFrame} style={style} title={title} />
      {body
        ? createPortal(
            <div onClickCapture={keepInside}>
              <TripperPublicProfile
                copy={publicCopy}
                editorialStories={editorialStories}
                journeyHrefs={NO_HREFS}
                locale={locale}
                stories={stories}
                typeCopy={typeCopy}
                view={view}
              />
            </div>,
            body,
          )
        : null}
    </>
  );
}
