"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ButtonV2 } from "@/components/ui/ButtonV2";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileSectionId } from "@/types/tripper";

/** Display order of the anchor links, as in the prototype. */
const LINK_ORDER: TripperProfileSectionId[] = ["journeys", "about", "atlas", "stories"];

interface TripperProfileSubnavProps {
  copy: TripperPublicProfileDict["subnav"];
  casualName: string;
  /** Sections marked false are not on the page, so they get no link. */
  hasContent?: Partial<Record<TripperProfileSectionId, boolean>>;
}

const LONG_NAME_LENGTH = 15;

/** Sticky bar under the site navbar: "TRIPPER / Name", section anchors (a menu until they fit) and the travel CTA. */
export function TripperProfileSubnav({ copy, casualName, hasContent }: TripperProfileSubnavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const links = LINK_ORDER.filter((key) => hasContent?.[key] !== false);
  const linkClass = cn(
    "text-sm text-primary transition-colors",
    "hover:text-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
  );

  return (
    <div className="sticky top-16 z-30 border-b border-gray-200 bg-ground/95 backdrop-blur" data-component="TripperProfileSubnav">
      <div className="rt-container flex h-16 items-center justify-between gap-4">
        <p
          className={cn(
            "line-clamp-2 min-w-0 break-words font-barlow-condensed text-2xl font-bold leading-[1.1] text-ink",
            // So that the longest one fits whole beside the buttons and links.
            casualName.length > LONG_NAME_LENGTH && "max-xl:line-clamp-3 max-xl:text-base",
          )}
        >
          <span className="uppercase">{copy.label}</span> / {casualName}
        </p>
        <nav aria-label={copy.navLabel} className="hidden shrink-0 lg:block">
          <ul className="flex gap-7">
            {links.map((key) => (
              <li key={key}>
                <a className={cn(linkClass, "flex min-h-11 items-center")} href={`#${key}`}>
                  {copy.links[key]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ButtonV2 asChild className="hidden shrink-0 whitespace-nowrap md:inline-flex" size="sm">
          <a href="#journeys">{interpolateTemplate(copy.cta, { name: casualName })}</a>
        </ButtonV2>
        <ButtonV2
          aria-controls="tripper-profile-menu"
          aria-expanded={isOpen}
          className="shrink-0 lg:hidden"
          onClick={() => setIsOpen((current) => !current)}
          size="sm"
          variant="outline"
        >
          {isOpen ? copy.closeMenu : copy.menu}
          {isOpen ? <X aria-hidden /> : <Menu aria-hidden />}
        </ButtonV2>
      </div>
      {isOpen ? (
        // Over the page: in the flow, closing it would move the section the link just scrolled to.
        <nav
          aria-label={copy.navLabel}
          className="absolute inset-x-0 top-full border-y border-gray-200 bg-ground shadow-sm lg:hidden"
          id="tripper-profile-menu"
        >
          <ul className="rt-container flex flex-col py-2">
            {links.map((key) => (
              <li key={key}>
                <a className={cn(linkClass, "flex min-h-11 items-center")} href={`#${key}`} onClick={() => setIsOpen(false)}>
                  {copy.links[key]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
