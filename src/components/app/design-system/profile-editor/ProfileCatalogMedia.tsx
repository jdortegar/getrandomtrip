"use client";

import { useState } from "react";
import { MediaItemEditor } from "@/components/app/dashboard/tripper/profile-editor/steps/MediaItemEditor";
import {
  tripperProfileContentFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { UsageExample } from "@/components/app/design-system/UsageExample";
import { useProfileFileIntake } from "@/hooks/useProfileFileIntake";
import type { TripperProfileStoredMediaItem } from "@/types/tripperProfile";

type MediaCase = "collapsed" | "expanded" | "upload";

function buildMediaCases(base: TripperProfileStoredMediaItem[]): Record<MediaCase, TripperProfileStoredMediaItem> {
  return {
    collapsed: base[0]!,
    expanded: { ...base[1]!, url: "https://www.instagram.com/getrandomtrip.es/" },
    upload: { id: "catalog-upload", isVisible: true, posterUrl: "", provider: "upload", title: { en: "", es: "" }, url: "" },
  };
}

const MEDIA_PANELS = {
  collapsed: "mediaItemCollapsed",
  expanded: "mediaItemExpanded",
  upload: "mediaItemUpload",
} as const;

export function ProfileCatalogMedia({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const [items, setItems] = useState(() => buildMediaCases(tripperProfileContentFixture(locale).mediaItems));
  const [expanded, setExpanded] = useState<Record<MediaCase, boolean>>({
    collapsed: false,
    expanded: true,
    upload: true,
  });
  const intakeFile = useProfileFileIntake(copy.toasts);

  function patchItem(key: MediaCase, patch: Partial<TripperProfileStoredMediaItem>) {
    setItems((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  }

  return (
    <div className="flex flex-col gap-6">
      {(Object.keys(MEDIA_PANELS) as MediaCase[]).map((key) => (
        <GalleryPanel key={key} title={catalog.panels[MEDIA_PANELS[key]]}>
          <ul className="max-w-3xl">
            <MediaItemEditor
              commonCopy={copy.common}
              copy={copy.media.item}
              index={0}
              isExpanded={expanded[key]}
              item={items[key]}
              onChange={(patch) => patchItem(key, patch)}
              onMove={() => undefined}
              onPosterSelect={async (file) => {
                const url = await intakeFile(file, "image");
                if (url) patchItem(key, { posterUrl: url });
              }}
              onRemove={() => undefined}
              onToggle={() => setExpanded((current) => ({ ...current, [key]: !current[key] }))}
              onVideoSelect={async (file) => {
                const url = await intakeFile(file, "video");
                if (url) patchItem(key, { url });
              }}
              providerLabel={copy.media.providers[items[key].provider]}
              sourceLocale={locale}
              textLocale={locale}
              total={1}
            />
          </ul>
        </GalleryPanel>
      ))}
      <UsageExample
        code={`<MediaItemEditor commonCopy={copy.common} copy={copy.media.item} index={i} isExpanded={open} item={item} onChange={patch} onMove={move} onPosterSelect={poster} onRemove={remove} onToggle={toggle} onVideoSelect={video} providerLabel={label} sourceLocale={sourceLocale} textLocale={textLocale} total={items.length} />`}
        label={catalog.panels.mediaItemExpanded}
      />
    </div>
  );
}
