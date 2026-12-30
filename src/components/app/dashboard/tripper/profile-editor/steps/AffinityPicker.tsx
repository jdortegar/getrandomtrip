"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import Chip from "@/components/Chip";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import {
  TRIPPER_PROFILE_MAX_AFFINITIES,
  TRIPPER_PROFILE_TEXT_LIMITS,
} from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { addTypedAffinity, profileProse, setText, toggleListedAffinity } from "@/lib/tripper-profile/edit";
import { suggestAffinities } from "@/lib/tripper-profile/suggestions";
import { AFFINITY_NAMES } from "@/lib/tripper-profile/texts";
import type { TripperProfileAffinity } from "@/types/tripper";
import type { ProfileStepProps, TripperProfileAffinityChoice } from "@/types/tripperProfile";

type AffinityPickerProps = Pick<ProfileStepProps, "content" | "copy" | "onChange" | "textLocale">;

/** Up to three affinities: suggested from what the Tripper wrote, or their own. */
export function AffinityPicker({ content, copy: editorCopy, onChange, textLocale }: AffinityPickerProps) {
  const { affinities: copy, affinityOptions } = editorCopy.perspective;
  const { affinities: chosen, sourceLocale } = content;
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState("");

  const chosenKeys = chosen.flatMap((affinity) => (affinity.kind === "listed" ? [affinity.key] : []));
  const suggested = suggestAffinities(profileProse(content), sourceLocale).filter((key) => !chosenKeys.includes(key));
  const count = interpolateTemplate(copy.count, {
    count: String(chosen.length),
    max: String(TRIPPER_PROFILE_MAX_AFFINITIES),
  });

  function setChosen(affinities: TripperProfileAffinityChoice[], message = "") {
    onChange((current) => ({ ...current, affinities }));
    setFeedback(message);
  }

  function handleToggle(key: TripperProfileAffinity) {
    const next = toggleListedAffinity(chosen, key);
    if (next) setChosen(next);
    else setFeedback(copy.full);
  }

  function handleAdd() {
    const result = addTypedAffinity(chosen, typed, sourceLocale, AFFINITY_NAMES);
    if (!result.ok) {
      setFeedback(copy[result.reason]);
      return;
    }
    setChosen(result.affinities, copy.added);
    setTyped("");
  }

  return (
    <div className="flex flex-col gap-5" data-component="AffinityPicker">
      <div className="flex flex-col gap-1.5">
        <p className="text-xs text-neutral-600">{copy.hint}</p>
        <p aria-live="polite" className="text-xs text-ink">
          {count}
        </p>
      </div>
      <div aria-label={copy.label} className="flex flex-wrap gap-2" role="group">
        {chosen.map((affinity, index) => (
          <Chip
            active
            key={affinity.kind === "listed" ? affinity.key : `custom-${index}`}
            onClick={() => setChosen(chosen.filter((other) => other !== affinity))}
            size="touch"
          >
            <Check aria-hidden className="h-4 w-4" />
            <span className="text-[13px] uppercase">
              {affinity.kind === "listed" ? affinityOptions[affinity.key] : affinity.label[sourceLocale]}
            </span>
          </Chip>
        ))}
        {suggested.map((key) => (
          <Chip key={key} onClick={() => handleToggle(key)} size="touch">
            <span className="text-[13px] uppercase">{affinityOptions[key]}</span>
          </Chip>
        ))}
      </div>
      <p className="text-xs text-neutral-500">{suggested.length > 0 ? copy.onlyChosen : copy.noSuggestions}</p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <FormField
            id="profile-affinity-custom"
            label={copy.customLabel}
            maxLength={TRIPPER_PROFILE_TEXT_LIMITS.customAffinity}
            onChange={(e) => {
              setTyped(e.target.value);
              setFeedback("");
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              handleAdd();
            }}
            placeholder={copy.customPlaceholder}
            size="sm"
            value={typed}
          />
        </div>
        <Button className="text-sm sm:mt-[26px]" onClick={handleAdd} size="md" type="button" variant="secondary">
          {copy.add}
          <Plus aria-hidden />
        </Button>
      </div>
      <p aria-live="polite" className="text-sm text-neutral-700 empty:hidden">
        {feedback}
      </p>

      {textLocale === sourceLocale
        ? null
        : chosen.map((affinity, index) =>
            affinity.kind === "custom" ? (
              <FormField
                id={`profile-affinity-${index}-translation`}
                key={`translation-${index}`}
                label={interpolateTemplate(copy.translationLabel, { affinity: affinity.label[sourceLocale] })}
                maxLength={TRIPPER_PROFILE_TEXT_LIMITS.customAffinity}
                onChange={(e) =>
                  onChange((current) => ({
                    ...current,
                    affinities: current.affinities.map((other) =>
                      other === affinity
                        ? { ...affinity, label: setText(affinity.label, textLocale, e.target.value) }
                        : other,
                    ),
                  }))
                }
                showCount
                size="sm"
                value={affinity.label[textLocale]}
              />
            ) : null,
          )}
    </div>
  );
}
