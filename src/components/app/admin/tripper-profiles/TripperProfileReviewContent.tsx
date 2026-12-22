import type { ReactNode } from "react";
import { TripperProfileReviewMedia } from "@/components/app/admin/tripper-profiles/TripperProfileReviewMedia";
import { TripperProfileReviewText } from "@/components/app/admin/tripper-profiles/TripperProfileReviewText";
import { getTypeLabel } from "@/lib/data/traveler-types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalizedText } from "@/lib/tripper-profile/content";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { TripperProfileAffinity } from "@/types/tripper";
import type { LocalizedText, TripperProfileContent } from "@/types/tripperProfile";

interface TripperProfileReviewContentProps {
  affinityLabels: Record<TripperProfileAffinity, string>;
  content: TripperProfileContent;
  copy: TripperProfileReviewDict;
  locale: Locale;
}

/** Everything in a submitted copy, for the admin who decides about it. */
export function TripperProfileReviewContent({
  affinityLabels,
  content,
  copy,
  locale,
}: TripperProfileReviewContentProps) {
  const { fields } = copy;
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const inLocale = (text: LocalizedText) => getLocalizedText(text, locale, content.sourceLocale);
  const placeName = (city: string, countryCode: string) =>
    [city, countryCode && countryNames.of(countryCode)].filter(Boolean).join(", ");

  const travelTypes = content.travelTypes.filter((card) => card.isSelected);
  const typePhotos = travelTypes.filter((card) => card.imageUrl);
  const links = [content.linkedinUrl, content.websiteUrl].filter(Boolean);

  const texts: [string, LocalizedText][] = [
    [fields.headline, content.headline],
    [fields.bioTitle, content.bio.title],
    [fields.bioLead, content.bio.lead],
    [fields.bioBody, content.bio.body],
    [fields.bioMore, content.bio.more],
  ];
  const facts: [string, ReactNode][] = [
    [fields.home, placeName(content.city, content.countryCode)],
    [fields.archetype, content.archetype && copy.archetypes[content.archetype]],
    [
      fields.affinities,
      content.affinities
        .map((item) => (item.kind === "listed" ? affinityLabels[item.key] : inLocale(item.label)))
        .join(" · "),
    ],
    [fields.travelTypes, travelTypes.map((card) => getTypeLabel(card.type, locale)).join(" · ")],
    [
      fields.places,
      content.places
        .map((place) => {
          const name = placeName(place.city, place.countryCode);
          return place.isLocalExpert ? `${name} (${copy.localExpert})` : name;
        })
        .join(" · "),
    ],
    [fields.featuredStories, content.featuredStoryIds.length || null],
    [
      fields.links,
      links.length > 0 && (
        <ul className="space-y-1">
          {links.map((link) => (
            <li key={link}>
              <a
                className="break-all text-primary underline underline-offset-4"
                href={link}
                rel="noopener noreferrer"
                target="_blank"
              >
                {link}
              </a>
            </li>
          ))}
        </ul>
      ),
    ],
  ];

  return (
    <div className="flex flex-col gap-10" data-component="TripperProfileReviewContent">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {content.portrait.url && (
          <TripperProfileReviewMedia caption={fields.portrait} kind="photo" url={content.portrait.url} />
        )}
        {content.cover.url && (
          <TripperProfileReviewMedia caption={fields.cover} kind="photo" url={content.cover.url} />
        )}
        {typePhotos.map((card) => (
          <TripperProfileReviewMedia
            caption={`${fields.travelTypes}: ${getTypeLabel(card.type, locale)}`}
            key={card.type}
            kind="photo"
            url={card.imageUrl}
          />
        ))}
      </div>

      <dl className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm font-semibold text-ink">{label}</dt>
            <dd className="break-words text-base text-neutral-600">{value || copy.none}</dd>
          </div>
        ))}
      </dl>

      {texts.map(([label, text]) => (
        <TripperProfileReviewText
          copy={copy}
          key={label}
          label={label}
          sourceLocale={content.sourceLocale}
          text={text}
        />
      ))}

      {content.mediaItems.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-ink">{fields.mediaItems}</h2>
          <ul className="flex flex-col gap-6">
            {content.mediaItems.map((item) => (
              <li className="flex flex-col gap-2" key={item.id}>
                {!item.isVisible && <p className="text-sm text-neutral-600">{copy.hidden}</p>}
                <TripperProfileReviewText
                  copy={copy}
                  label={item.provider}
                  sourceLocale={content.sourceLocale}
                  text={item.title}
                />
                {item.provider === "upload" && item.url ? (
                  <TripperProfileReviewMedia caption={inLocale(item.title)} kind="video" url={item.url} />
                ) : (
                  <a
                    className="break-all text-primary underline underline-offset-4"
                    href={item.url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {item.url}
                  </a>
                )}
                {item.posterUrl && (
                  <TripperProfileReviewMedia caption={inLocale(item.title)} kind="photo" url={item.posterUrl} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {content.gallery.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-ink">{fields.gallery}</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {content.gallery.map((item) => (
              <TripperProfileReviewMedia
                caption={[...new Set([item.caption.es, item.caption.en])].filter(Boolean).join(" / ")}
                key={item.id}
                kind={item.kind}
                url={item.url}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
