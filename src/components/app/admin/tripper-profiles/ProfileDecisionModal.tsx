"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle, Modal } from "@/components/ui/Modal";
import { TextAreaInput } from "@/components/ui/TextAreaInput";
import { TRIPPER_PROFILE_MAX_REVIEW_NOTE } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import {
  TripperProfileConflictError,
  publishTripperProfile,
  requestTripperProfileChanges,
} from "@/lib/tripper-profile/client";
import type { TripperProfileEditorAdmin } from "@/types/tripperProfile";

export type ProfileDecision = "publish" | "requestChanges";

interface ProfileDecisionModalProps extends TripperProfileEditorAdmin {
  decision: ProfileDecision;
  /** The Tripper may have left changes in the draft that they never submitted. */
  hasUnsentChanges: boolean;
  onClose: () => void;
  /** Saves what is on screen. Its revision, or null when it could not be saved. */
  onStore: () => Promise<number | null>;
  userId: string;
  waitingVersionId: string | null;
}

/** Confirms a publication or asks the Tripper for changes; both include what the admin just edited. */
export function ProfileDecisionModal({
  backHref,
  copy,
  decision,
  hasUnsentChanges,
  isTripper,
  name,
  onClose,
  onStore,
  userId,
  waitingVersionId,
}: ProfileDecisionModalProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [hasConfirmedRights, setHasConfirmedRights] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isPublishing = decision === "publish";
  const text = copy[decision];
  const canConfirm = isPublishing ? hasConfirmedRights : note.trim() !== "";

  async function handleConfirm() {
    if (isSaving || !canConfirm) return;
    setIsSaving(true);
    setError(null);
    try {
      const revision = await onStore();
      if (revision === null) {
        setError(copy.errors.notSaved);
        return;
      }
      if (isPublishing) await publishTripperProfile(userId, { note: note.trim(), revision, waitingVersionId });
      else await requestTripperProfileChanges(waitingVersionId ?? "", note.trim());
      toast.success(isPublishing && !isTripper ? copy.publish.donePrivate : text.done);
      router.push(backHref);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof TripperProfileConflictError ? copy.errors.changed : copy.errors.failed);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal className="max-w-lg p-6 sm:p-8" onOpenChange={(open) => (open || isSaving ? undefined : onClose())} open>
      <DialogHeader className="gap-3 text-left">
        <DialogTitle className="font-barlow-condensed text-3xl font-bold leading-none text-ink">{text.title}</DialogTitle>
        <DialogDescription className="text-sm text-neutral-600">
          {interpolateTemplate(isPublishing && !isTripper ? copy.publish.bodyPrivate : text.body, { name })}
        </DialogDescription>
      </DialogHeader>
      {isPublishing && hasUnsentChanges ? (
        <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-ink" role="note">
          {interpolateTemplate(copy.publish.unsentWarning, { name })}
        </p>
      ) : null}
      <div className="mt-5">
        <TextAreaInput
          disabled={isSaving}
          id="profile-decision-note"
          label={text.noteLabel}
          maxLength={TRIPPER_PROFILE_MAX_REVIEW_NOTE}
          onChange={(event) => setNote(event.target.value)}
          placeholder={text.notePlaceholder}
          size="sm"
          value={note}
        />
      </div>
      {isPublishing ? (
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm text-ink" htmlFor="profile-publish-rights">
          <input
            checked={hasConfirmedRights}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            disabled={isSaving}
            id="profile-publish-rights"
            onChange={(event) => setHasConfirmedRights(event.target.checked)}
            type="checkbox"
          />
          {copy.publish.rightsLabel}
        </label>
      ) : null}
      {error ? (
        <p className="mt-4 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      <DialogFooter className="mt-8 flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          className="min-h-11 whitespace-nowrap sm:min-h-9"
          disabled={isSaving}
          onClick={onClose}
          size="sm"
          type="button"
          variant="ghost"
        >
          {copy.cancel}
        </Button>
        <Button
          aria-busy={isSaving || undefined}
          className="min-h-11 whitespace-nowrap sm:min-h-9"
          disabled={isSaving || !canConfirm}
          onClick={() => void handleConfirm()}
          size="sm"
          type="button"
        >
          {isSaving ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {isSaving ? text.saving : text.confirm}
        </Button>
      </DialogFooter>
    </Modal>
  );
}
