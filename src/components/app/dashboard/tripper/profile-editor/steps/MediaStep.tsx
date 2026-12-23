"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FormField, FormSelectField } from "@/components/ui/FormField";
import { PanelCard } from "@/components/common/PanelCard";
import { GalleryEditor } from "@/components/app/dashboard/tripper/profile-editor/steps/GalleryEditor";
import { MediaItemEditor } from "@/components/app/dashboard/tripper/profile-editor/steps/MediaItemEditor";
import { profileFileKind } from "@/hooks/useProfileFileIntake";
import { TRIPPER_PROFILE_MAX_GALLERY_ITEMS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import {
  TRIPPER_PROFILE_MEDIA_PROVIDERS,
  createProfileItemId,
  moveListItem,
} from "@/lib/helpers/tripperProfileEditor";
import { patchById } from "@/lib/tripper-profile/edit";
import type { TripperProfileMediaProvider } from "@/types/tripper";
import type {
  ProfileStepProps,
  TripperProfileContent,
  TripperProfileStoredGalleryItem,
  TripperProfileStoredMediaItem,
} from "@/types/tripperProfile";

export function MediaStep({ content, copy: editorCopy, onChange, onFile, textLocale }: ProfileStepProps) {
  const { gallery, mediaItems: items, sourceLocale } = content;
  const { common, media: copy, toasts } = editorCopy;
  const [provider, setProvider] = useState<TripperProfileMediaProvider>("youtube");
  const [expandedId, setExpandedId] = useState<string | null>(items[0]?.id ?? null);

  const patch = (change: Partial<TripperProfileContent>) => onChange((current) => ({ ...current, ...change }));
  const patchItem = (id: string, change: Partial<TripperProfileStoredMediaItem>) =>
    onChange((current) => ({ ...current, mediaItems: patchById(current.mediaItems, id, change) }));

  function handleAdd() {
    const item: TripperProfileStoredMediaItem = {
      id: createProfileItemId("media"),
      isVisible: true,
      posterUrl: "",
      provider,
      title: { en: "", es: "" },
      url: "",
    };
    patch({ mediaItems: [...items, item] });
    setExpandedId(item.id);
  }

  async function handleFile(id: string, file: File, field: "posterUrl" | "url") {
    const url = await onFile(file, field === "url" ? "video" : "image");
    if (url) patchItem(id, { [field]: url });
  }

  async function handleGalleryFiles(files: File[]) {
    const slots = Math.max(0, TRIPPER_PROFILE_MAX_GALLERY_ITEMS - gallery.length);
    if (files.length > slots) toast.info(toasts.galleryFull);
    for (const file of files.slice(0, slots)) {
      const kind = profileFileKind(file) ?? "image";
      const url = await onFile(file, kind);
      if (!url) continue;
      const added: TripperProfileStoredGalleryItem = {
        caption: { en: "", es: "" },
        id: createProfileItemId("gallery"),
        kind: kind === "video" ? "video" : "photo",
        url,
      };
      onChange((current) => ({
        ...current,
        gallery: [...current.gallery, added].slice(0, TRIPPER_PROFILE_MAX_GALLERY_ITEMS),
      }));
    }
  }

  return (
    <div className="flex flex-col gap-6" data-component="MediaStep">
      <PanelCard meta={interpolateTemplate(copy.itemsMeta, { count: String(items.length) })}>
        <p className="text-xs text-neutral-600">{copy.itemsIntro}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormSelectField
              id="media-provider"
              label={copy.addLabel}
              onChange={(e) => setProvider(e.target.value as TripperProfileMediaProvider)}
              size="sm"
              value={provider}
            >
              {TRIPPER_PROFILE_MEDIA_PROVIDERS.map((option) => (
                <option key={option} value={option}>
                  {copy.providers[option]}
                </option>
              ))}
            </FormSelectField>
          </div>
          <Button className="text-sm" onClick={handleAdd} size="md" type="button" variant="secondary">
            {copy.addCta}
            <Plus aria-hidden />
          </Button>
        </div>

        {items.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {items.map((item, index) => (
              <MediaItemEditor
                commonCopy={common}
                copy={copy.item}
                index={index}
                isExpanded={expandedId === item.id}
                item={item}
                key={item.id}
                onChange={(change) => patchItem(item.id, change)}
                onMove={(direction) => patch({ mediaItems: moveListItem(items, index, direction) })}
                onPosterSelect={(file) => handleFile(item.id, file, "posterUrl")}
                onRemove={() => patch({ mediaItems: items.filter((other) => other.id !== item.id) })}
                onToggle={() => setExpandedId((current) => (current === item.id ? null : item.id))}
                onVideoSelect={(file) => handleFile(item.id, file, "url")}
                providerLabel={copy.providers[item.provider]}
                sourceLocale={sourceLocale}
                textLocale={textLocale}
                total={items.length}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-ground px-4 py-6 text-center text-sm text-neutral-500">
            {copy.itemsEmpty}
          </p>
        )}
        <p className="text-xs text-neutral-500">{copy.itemsFootnote}</p>
      </PanelCard>

      <GalleryEditor
        commonCopy={common}
        copy={copy.gallery}
        items={gallery}
        onAddFiles={handleGalleryFiles}
        onChange={(next) => patch({ gallery: next })}
        sourceLocale={sourceLocale}
        textLocale={textLocale}
      />

      <PanelCard className="gap-5" title={copy.otherTitle}>
        <FormField
          id="media-linkedin"
          inputMode="url"
          label={copy.linkedin.label}
          onChange={(e) => patch({ linkedinUrl: e.target.value })}
          placeholder={copy.linkedin.placeholder}
          size="sm"
          type="url"
          value={content.linkedinUrl}
        />
        <FormField
          id="media-website"
          inputMode="url"
          label={copy.website.label}
          onChange={(e) => patch({ websiteUrl: e.target.value })}
          placeholder={copy.website.placeholder}
          size="sm"
          type="url"
          value={content.websiteUrl}
        />
      </PanelCard>
    </div>
  );
}
