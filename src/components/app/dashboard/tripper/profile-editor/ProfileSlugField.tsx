"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { TRIPPER_PROFILE_TEXT_LIMITS } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { TripperProfileSlugError } from "@/lib/tripper-profile/client";
import { normalizeSlugInput, trimSlugInput } from "@/lib/tripper/slug";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";

interface ProfileSlugFieldProps {
  copy: TripperProfileEditorDict["identity"]["slug"];
  /** Reports what is typed, so it survives a change of step. */
  onInput?: (value: string) => void;
  /** Stores it at once and returns what was stored. */
  onSave: (slug: string) => Promise<string>;
  /** The address in use; empty when there is none yet. */
  savedSlug: string;
  /** What was typed before and not saved yet. */
  typed?: string;
}

/** The public URL. It is not part of the draft: it has its own button and skips the review. */
export function ProfileSlugField({ copy, onInput, onSave, savedSlug, typed = savedSlug }: ProfileSlugFieldProps) {
  const [value, setValue] = useState(typed);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isChanged = trimSlugInput(value) !== savedSlug;

  function handleInput(next: string) {
    setValue(next);
    onInput?.(next);
  }

  async function handleSave() {
    if (isSaving || !isChanged) return;
    setIsSaving(true);
    setError(null);
    try {
      handleInput(await onSave(trimSlugInput(value)));
      toast.success(copy.saved);
    } catch (failure) {
      if (!(failure instanceof TripperProfileSlugError)) setError(copy.failed);
      else setError(failure.issue === "tripper_slug_taken" ? copy.taken : copy.invalid);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-3" data-component="ProfileSlugField">
      <div className="w-full">
        <FormField
          aria-invalid={error ? true : undefined}
          hint={
            <>
              <span className="block">{copy.rules}</span>
              {isChanged && savedSlug ? <span className="block text-amber-800">{copy.warning}</span> : null}
              <span aria-live="polite" className="block text-red-700">
                {error}
              </span>
            </>
          }
          id="profile-slug"
          label={copy.label}
          lead={copy.prefix}
          maxLength={TRIPPER_PROFILE_TEXT_LIMITS.slug}
          onChange={(e) => {
            handleInput(normalizeSlugInput(e.target.value));
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void handleSave();
          }}
          showCount
          size="sm"
          spellCheck={false}
          value={value}
        />
      </div>
      {isChanged || isSaving ? (
        <Button
          aria-busy={isSaving || undefined}
          disabled={isSaving}
          onClick={() => void handleSave()}
          size="sm"
          type="button"
          variant="secondary"
        >
          {isSaving ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {isSaving ? copy.saving : copy.save}
        </Button>
      ) : null}
    </div>
  );
}
