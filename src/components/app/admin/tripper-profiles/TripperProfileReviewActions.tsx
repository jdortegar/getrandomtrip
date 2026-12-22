"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Modal,
} from "@/components/ui/Modal";
import { TextAreaInput } from "@/components/ui/TextAreaInput";
import { TRIPPER_PROFILE_MAX_REVIEW_NOTE } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";

type Decision = "approve" | "request-changes";

interface TripperProfileReviewActionsProps {
  copy: Pick<TripperProfileReviewDict, "actions" | "errors" | "toasts">;
  /** Where to go once the decision is saved. */
  queueHref: string;
  versionId: string;
}

export function TripperProfileReviewActions({
  copy,
  queueHref,
  versionId,
}: TripperProfileReviewActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState<Decision | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { actions } = copy;
  const isApproving = open !== "request-changes";

  async function handleConfirm(decision: Decision) {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/tripper-profiles/versions/${versionId}/${decision}`,
        {
          body: JSON.stringify(decision === "approve" ? {} : { note: note.trim() }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );
      if (!response.ok) {
        setError(response.status === 409 ? copy.errors.notWaiting : copy.errors.failed);
        return;
      }
      toast.success(decision === "approve" ? copy.toasts.approved : copy.toasts.changesRequested);
      router.push(queueHref);
      router.refresh();
    } catch {
      setError(copy.errors.failed);
    } finally {
      setIsSaving(false);
    }
  }

  function handleOpenChange(isOpen: boolean) {
    if (isOpen || isSaving) return;
    setOpen(null);
    setError(null);
  }

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row"
      data-component="TripperProfileReviewActions"
    >
      <Button onClick={() => setOpen("approve")} type="button">
        {actions.approve}
      </Button>
      <Button onClick={() => setOpen("request-changes")} type="button" variant="secondary">
        {actions.requestChanges}
      </Button>

      <Modal className="max-w-md" onOpenChange={handleOpenChange} open={open !== null}>
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-ink">
            {isApproving ? actions.confirmApproveTitle : actions.requestChanges}
          </DialogTitle>
          <DialogDescription className="text-sm text-ink">
            {isApproving ? actions.confirmApproveBody : actions.requestChangesBody}
          </DialogDescription>
        </DialogHeader>
        {!isApproving && (
          <div className="mt-4">
            <TextAreaInput
              disabled={isSaving}
              id="tripper-profile-review-note"
              label={actions.noteLabel}
              maxLength={TRIPPER_PROFILE_MAX_REVIEW_NOTE}
              onChange={(event) => setNote(event.target.value)}
              placeholder={actions.notePlaceholder}
              value={note}
            />
          </div>
        )}
        {error && (
          <p className="mt-4 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        <DialogFooter className="mt-6">
          <Button
            disabled={isSaving}
            onClick={() => handleOpenChange(false)}
            type="button"
            variant="secondary"
          >
            {actions.cancel}
          </Button>
          <Button
            aria-busy={isSaving}
            disabled={isSaving || (!isApproving && !note.trim())}
            onClick={() => void handleConfirm(isApproving ? "approve" : "request-changes")}
            type="button"
          >
            {isSaving && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {isApproving
              ? isSaving ? actions.approving : actions.approve
              : isSaving ? actions.sending : actions.send}
          </Button>
        </DialogFooter>
      </Modal>
    </div>
  );
}
