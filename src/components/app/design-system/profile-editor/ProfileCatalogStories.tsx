"use client";

import { useState } from "react";
import { StoriesStep } from "@/components/app/dashboard/tripper/profile-editor/steps/StoriesStep";
import {
  tripperProfileStoriesFixture,
  type ProfileCatalogExampleProps,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryPanel } from "@/components/app/design-system/GalleryPanel";
import { useCatalogProfile } from "@/components/app/design-system/profile-editor/useCatalogProfile";
import { UsageExample } from "@/components/app/design-system/UsageExample";

function noop() {}

export function ProfileCatalogStories({ catalog, copy, locale }: ProfileCatalogExampleProps) {
  const [stories] = useState(() => tripperProfileStoriesFixture(locale));
  const step = useCatalogProfile(copy, locale);

  return (
    <div className="flex flex-col gap-6">
      <GalleryPanel className="bg-ground" title={catalog.panels.stepStories}>
        <div className="max-w-3xl">
          <StoriesStep
            content={step.content}
            copy={copy}
            onChange={step.onChange}
            onPreview={noop}
            stories={stories}
          />
        </div>
      </GalleryPanel>
      <GalleryPanel className="bg-ground" title={catalog.panels.storiesEmpty}>
        <div className="max-w-3xl">
          <StoriesStep
            blogHref="/dashboard/tripper/blog"
            content={step.content}
            copy={copy}
            onChange={step.onChange}
            onPreview={noop}
            stories={[]}
          />
        </div>
      </GalleryPanel>
      <UsageExample
        code={`<StoriesStep content={content} copy={copy} onChange={update} onPreview={handlePreview} stories={stories} />`}
        label={catalog.panels.stepStories}
      />
    </div>
  );
}
