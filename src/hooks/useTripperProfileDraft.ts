"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { requestCopyTranslation } from "@/lib/ai/requestCopyTranslation";
import {
  TripperProfileConflictError,
  TripperProfileInReviewError,
  TripperProfileIssuesError,
  saveTripperProfileDraft,
  submitTripperProfile,
  withdrawTripperProfile,
} from "@/lib/tripper-profile/client";
import { findMissingProfileFields } from "@/lib/tripper-profile/content";
import { applyProfileTranslation, collectProfileTexts, otherLocale } from "@/lib/tripper-profile/translation";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type {
  ProfileStepProps,
  TripperProfileContent,
  TripperProfileDraftResponse,
  TripperProfileIssue,
} from "@/types/tripperProfile";

export type ProfileSaveState = "clean" | "dirty" | "saving" | "saved";

interface ProfileProblems {
  issues: TripperProfileIssue[];
  when: "save" | "submit";
}

const reviewOf = (draft: TripperProfileDraftResponse) => ({
  hasUnsubmittedChanges: draft.hasUnsubmittedChanges,
  isPublished: draft.publishedAt !== null,
  reviewNote: draft.reviewNote,
  status: draft.status,
});

/**
 * The draft being edited and what can be done with it. Without `userId`
 * nothing leaves the browser: that is how the design system shows the editor.
 * An admin can go on editing while the profile waits for review.
 */
export function useTripperProfileDraft(
  initial: TripperProfileDraftResponse,
  copy: TripperProfileEditorDict,
  userId?: string,
  isAdmin = false,
) {
  const [content, setContent] = useState(initial.content);
  const [saveState, setSaveState] = useState<ProfileSaveState>("clean");
  const [savedAt, setSavedAt] = useState(() => (initial.savedAt ? new Date(initial.savedAt) : null));
  /** Null once something is saved from here. */
  const [savedBy, setSavedBy] = useState(initial.savedBy);
  const [review, setReview] = useState(() => reviewOf(initial));
  const [problems, setProblems] = useState<ProfileProblems | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const isLocked = !isAdmin && review.status === "PENDING_REVIEW";
  const contentRef = useRef(initial.content);
  const revisionRef = useRef(initial.revision);
  const storedRef = useRef(initial.content);
  const refusedRef = useRef<TripperProfileContent | null>(null);
  const isLockedRef = useRef(isLocked);
  // One save at a time: two at once would carry the same revision and look like a conflict.
  const queueRef = useRef<Promise<boolean>>(Promise.resolve(true));

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  useEffect(() => {
    if (saveState !== "dirty" && saveState !== "saving") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  const update: ProfileStepProps["onChange"] = (change) => {
    // An upload can end after the profile was submitted.
    if (isLockedRef.current) return;
    contentRef.current = change(contentRef.current);
    setContent(contentRef.current);
    setSaveState((current) => (current === "saving" ? current : "dirty"));
    setReview((current) => ({ ...current, hasUnsubmittedChanges: true }));
    setProblems(null);
  };

  function reportFailure(error: unknown, when: ProfileProblems["when"], message: string) {
    if (error instanceof TripperProfileConflictError) {
      // Stays until closed: it says how to keep the unsaved changes.
      toast.warning(copy.toasts.saveConflict, { duration: Infinity, id: "tripper-profile-conflict" });
    } else if (error instanceof TripperProfileInReviewError) {
      toast.warning(copy.toasts.saveLocked, { duration: Infinity, id: "tripper-profile-conflict" });
    } else if (error instanceof TripperProfileIssuesError) {
      setProblems({ issues: error.issues, when });
      toast.error(when === "save" ? copy.toasts.saveInvalid : copy.toasts.submitFailed);
    } else {
      toast.error(message);
    }
  }

  async function storeLatest(): Promise<boolean> {
    const sent: TripperProfileContent = contentRef.current;
    if (sent === storedRef.current && revisionRef.current > 0) return true;
    setSaveState("saving");
    try {
      if (userId) revisionRef.current = await saveTripperProfileDraft(userId, sent, revisionRef.current);
      storedRef.current = sent;
      setSavedAt(new Date());
      setSavedBy(null);
      const isCurrent = contentRef.current === sent;
      setSaveState(isCurrent ? "saved" : "dirty");
      return isCurrent;
    } catch (error) {
      if (error instanceof TripperProfileIssuesError) refusedRef.current = sent;
      setSaveState("dirty");
      reportFailure(error, "save", copy.toasts.saveFailed);
      return false;
    }
  }

  /** Waits for the save in progress. True when what is on screen is stored. */
  function store(): Promise<boolean> {
    queueRef.current = queueRef.current.then(storeLatest);
    return queueRef.current;
  }

  /** Saves what is on screen. Its revision, or null when it could not be saved. */
  async function storeForDecision(): Promise<number | null> {
    return (await store()) ? revisionRef.current : null;
  }

  /** For a change of step: speaks up only when it fails, and never resends what the server refused. */
  function saveQuietly() {
    const latest = contentRef.current;
    if (latest !== storedRef.current && latest !== refusedRef.current) void store();
  }

  async function save() {
    if (saveState !== "saving" && (await store())) toast.success(copy.toasts.draftSaved);
  }

  /** Lists what is missing; true when the profile can be submitted. */
  function checkBeforeSubmit(): boolean {
    const issues = findMissingProfileFields(contentRef.current);
    setProblems(issues.length > 0 ? { issues, when: "submit" } : null);
    return issues.length === 0;
  }

  /** Stores the latest changes first: the review gets exactly what is on screen. */
  async function submit() {
    if (!(await store())) return;
    try {
      if (userId) await submitTripperProfile(userId, revisionRef.current);
      setReview((current) => ({
        ...current,
        hasUnsubmittedChanges: false,
        reviewNote: null,
        status: "PENDING_REVIEW",
      }));
      toast.success(copy.toasts.submitted);
    } catch (error) {
      reportFailure(error, "submit", copy.toasts.submitFailed);
    }
  }

  /** Unlocks the profile, starting from the stored draft: an admin may have corrected it meanwhile. */
  async function withdraw() {
    if (isWithdrawing) return;
    setIsWithdrawing(true);
    try {
      const latest = userId
        ? await withdrawTripperProfile(userId)
        : { ...initial, content: contentRef.current, status: "DRAFT" as const };
      contentRef.current = latest.content;
      storedRef.current = latest.content;
      revisionRef.current = latest.revision;
      setContent(latest.content);
      setSavedAt(latest.savedAt ? new Date(latest.savedAt) : null);
      setSavedBy(latest.savedBy);
      setSaveState("clean");
      setReview(reviewOf(latest));
    } catch {
      toast.error(copy.toasts.withdrawFailed);
    } finally {
      setIsWithdrawing(false);
    }
  }

  /** True when the other language changed. */
  async function translate(scope: "all" | "missing"): Promise<boolean> {
    if (isTranslating) return false;
    const texts = collectProfileTexts(contentRef.current, scope);
    if (texts.length === 0) {
      toast.info(copy.language.nothing);
      return false;
    }
    setIsTranslating(true);
    try {
      const translated = await requestCopyTranslation(
        texts.map(({ source }) => ({ html: false, text: source })),
        otherLocale(contentRef.current.sourceLocale),
      );
      update((current) => applyProfileTranslation(current, texts, translated));
      toast.success(copy.language.done);
      return true;
    } catch {
      toast.error(copy.language.failed);
      return false;
    } finally {
      setIsTranslating(false);
    }
  }

  return {
    checkBeforeSubmit,
    content,
    isLocked,
    isTranslating,
    isWithdrawing,
    problems,
    review,
    save,
    savedAt,
    savedBy,
    saveQuietly,
    saveState,
    storeForDecision,
    submit,
    translate,
    update,
    withdraw,
  };
}
