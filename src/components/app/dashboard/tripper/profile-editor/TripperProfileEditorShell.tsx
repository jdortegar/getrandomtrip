"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProfileAdminActions } from "@/components/app/admin/tripper-profiles/ProfileAdminActions";
import { ProfileAdminNotice } from "@/components/app/admin/tripper-profiles/ProfileAdminNotice";
import { ProfileDecisionModal, type ProfileDecision } from "@/components/app/admin/tripper-profiles/ProfileDecisionModal";
import { ProfileEditorAside } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorAside";
import { ProfileEditorFooterNav } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorFooterNav";
import { ProfileEditorHeader, type ProfileSubmitState } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorHeader";
import { ProfileEditorProblems } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorProblems";
import { ProfileEditorStatusBar } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorStatusBar";
import { ProfileEditorStepHeader } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorStepHeader";
import { ProfileEditorStepNav } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorStepNav";
import { ProfileEditorSubmitModal } from "@/components/app/dashboard/tripper/profile-editor/ProfileEditorSubmitModal";
import { ProfileLanguageBar } from "@/components/app/dashboard/tripper/profile-editor/ProfileLanguageBar";
import { ProfilePreviewModal } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewModal";
import { ProfilePreviewPanel } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewPanel";
import { ProfileReviewBanner } from "@/components/app/dashboard/tripper/profile-editor/ProfileReviewBanner";
import { TripperProfileEditorStep } from "@/components/app/dashboard/tripper/profile-editor/TripperProfileEditorStep";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useProfileFileIntake, type ProfileFileKind } from "@/hooks/useProfileFileIntake";
import { useTripperProfileDraft } from "@/hooks/useTripperProfileDraft";
import { TRIPPER_PROFILE_FIELD_IDS } from "@/lib/constants/TRIPPER_PROFILE_FIELD_IDS";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { changeTripperProfileUrl, uploadTripperProfileFile } from "@/lib/tripper-profile/client";
import { findMissingProfileFields } from "@/lib/tripper-profile/content";
import { TRIPPER_PROFILE_STEPS, getProfileProgress, issueField, issueStep } from "@/lib/tripper-profile/progress";
import { changeSourceLocale, otherLocale } from "@/lib/tripper-profile/translation";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import type { TripperProfileStepId, TripperProfileStoryOption, TripperProfileTravelerType } from "@/types/tripper";
import type { TripperProfileDraftResponse, TripperProfileEditorAdmin, TripperProfileIssue } from "@/types/tripperProfile";

interface TripperProfileEditorShellProps {
  /** Set when an admin fills or reviews someone else's profile. */
  admin?: TripperProfileEditorAdmin;
  copy: TripperProfileEditorDict;
  /** Randomtrip's picks, shown in the preview while the Tripper features no stories. */
  editorialStories: TripperProfileStoryOption[];
  initial: TripperProfileDraftResponse;
  locale: Locale;
  /** Types with an active experience; in the preview the others are signed by Randomtrip. */
  offeredTypes?: TripperProfileTravelerType[];
  /** The public URL in use; empty when there is none yet. */
  slug: string;
  /** The Tripper's own published blog posts. */
  stories: TripperProfileStoryOption[];
  /** Whose profile it is. Without it nothing leaves the browser (design system). */
  userId?: string;
}

/** Steps with texts that exist in both languages. */
const TRANSLATED_STEPS: TripperProfileStepId[] = ["identity", "perspective", "media"];

export function TripperProfileEditorShell({
  admin,
  copy,
  editorialStories,
  initial,
  locale,
  offeredTypes,
  slug: initialSlug,
  stories,
  userId,
}: TripperProfileEditorShellProps) {
  const draft = useTripperProfileDraft(initial, copy, userId, !!admin);
  const { content, review } = draft;
  const [position, setPosition] = useState<{ fieldId?: string; step: TripperProfileStepId }>({ step: "identity" });
  const [reviewed, setReviewed] = useState<ReadonlySet<TripperProfileStepId>>(new Set());
  const [textLocale, setTextLocale] = useState<Locale>(content.sourceLocale);
  const [slug, setSlug] = useState(initialSlug);
  const [typedSlug, setTypedSlug] = useState(initialSlug);
  const [openDialog, setOpenDialog] = useState<ProfileDecision | "preview" | "submit" | null>(null);
  const isWide = useMediaQuery("(min-width: 1280px)");

  const { step } = position;
  const stepIndex = TRIPPER_PROFILE_STEPS.findIndex((other) => other.id === step);
  const nextStep = TRIPPER_PROFILE_STEPS[stepIndex + 1]?.id ?? null;
  const progress = useMemo(
    () => getProfileProgress(content, findMissingProfileFields(content), reviewed),
    [content, reviewed],
  );

  const upload = useCallback(
    (file: File, kind: ProfileFileKind) => uploadTripperProfileFile(userId ?? "", file, kind),
    [userId],
  );
  const intakeFile = useProfileFileIntake(copy.toasts, userId ? upload : undefined);

  const mainRef = useRef<HTMLDivElement>(null);
  const hasMovedRef = useRef(false);
  useEffect(() => {
    if (!hasMovedRef.current) return;
    const field = position.fieldId ? document.getElementById(position.fieldId) : null;
    if (field) {
      const details = field.closest("details");
      if (details) details.open = true;
      field.scrollIntoView({ behavior: "smooth", block: "center" });
      field.focus({ preventScroll: true });
      return;
    }
    mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [position]);

  /** Every change of step stores the draft; it does not wait, so moving stays instant. */
  function goTo(next: TripperProfileStepId, fieldId?: string) {
    draft.saveQuietly();
    hasMovedRef.current = true;
    setReviewed((current) => new Set(current).add(step));
    setPosition({ fieldId, step: next });
  }

  function handleProblem(issue: TripperProfileIssue) {
    const language = issue.path.split(".").at(-1);
    setTextLocale(hasLocale(language) ? language : content.sourceLocale);
    goTo(issueStep(issue), TRIPPER_PROFILE_FIELD_IDS[issueField(issue)]);
  }

  function handleSubmit() {
    if (draft.checkBeforeSubmit()) setOpenDialog(admin ? "publish" : "submit");
    else {
      hasMovedRef.current = true;
      setPosition({ step });
    }
  }

  async function handleSlugSave(value: string) {
    const saved = userId ? await changeTripperProfileUrl(userId, value) : value;
    setSlug(saved);
    return saved;
  }

  const isWaiting = review.status === "PENDING_REVIEW";
  const canSubmit = !draft.isLocked && (review.hasUnsubmittedChanges || review.status !== "APPROVED");
  // Whatever the draft had when the admin opened it may be the Tripper's.
  const hasUnsentChanges =
    !!admin?.isTripper && !isWaiting && initial.revision > 0 && (initial.hasUnsubmittedChanges || initial.status !== "APPROVED");
  let savedByOther: string | undefined;
  if (admin && draft.savedBy === "owner") savedByOther = interpolateTemplate(admin.copy.savedByOwner, { name: admin.name });
  if (!admin && draft.savedBy === "randomtrip") savedByOther = copy.status.savedByRandomtrip;
  let submitState: ProfileSubmitState = review.isPublished ? "published" : "first";
  if (!canSubmit) submitState = draft.isLocked ? "waiting" : "upToDate";
  const previewProps = { content, copy: copy.preview, editorialStories, locale: textLocale, offeredTypes, stories };

  return (
    <div
      className="rt-container flex flex-col gap-8 py-8 text-left sm:py-10"
      data-component="TripperProfileEditorShell"
    >
      <ProfileEditorHeader
        actions={
          admin ? (
            <ProfileAdminActions
              canPublish={canSubmit}
              copy={admin.copy}
              isWaiting={isWaiting}
              onPublish={handleSubmit}
              onRequestChanges={() => setOpenDialog("requestChanges")}
            />
          ) : undefined
        }
        copy={admin ? { ...copy.header, ...admin.copy.header, title: admin.name } : copy.header}
        onPreview={() => setOpenDialog("preview")}
        onSubmit={handleSubmit}
        submitState={submitState}
      />
      <ProfileEditorStatusBar
        copy={admin ? { ...copy.status, descriptions: admin.copy.descriptions } : copy.status}
        hasUnsubmittedChanges={review.hasUnsubmittedChanges}
        locale={locale}
        onSave={() => void draft.save()}
        savedAt={draft.savedAt}
        savedByOther={savedByOther}
        saveState={draft.saveState}
        status={review.status}
      />
      {admin ? (
        <ProfileAdminNotice
          copy={admin.copy.notice}
          isTripper={admin.isTripper}
          name={admin.name}
          reviewNote={review.reviewNote}
          status={review.status}
        />
      ) : (
        <ProfileReviewBanner copy={copy.review} {...review} isWithdrawing={draft.isWithdrawing} onWithdraw={() => void draft.withdraw()} />
      )}

      <div
        className={cn(
          "grid grid-cols-1 gap-8",
          "lg:grid-cols-[184px_minmax(0,1fr)] xl:grid-cols-[184px_minmax(0,1fr)_280px]",
        )}
      >
        <div className="min-w-0 lg:sticky lg:top-36 lg:self-start">
          <ProfileEditorStepNav activeStep={step} copy={copy.nav} onSelect={goTo} progress={progress} />
        </div>

        <div className="flex min-w-0 scroll-mt-36 flex-col gap-6" ref={mainRef}>
          {draft.problems ? (
            <ProfileEditorProblems
              copy={copy.issues}
              issues={draft.problems.issues}
              onSelect={handleProblem}
              stepCopy={copy.nav.steps}
              title={draft.problems.when === "save" ? copy.issues.saveTitle : copy.issues.submitTitle}
            />
          ) : null}
          <ProfileEditorStepHeader eyebrow={copy[step].eyebrow} lead={copy[step].lead} title={copy[step].title} />
          <fieldset className="flex min-w-0 flex-col gap-6" disabled={draft.isLocked}>
            {TRANSLATED_STEPS.includes(step) ? (
              <ProfileLanguageBar
                copy={copy.language}
                isTranslating={draft.isTranslating}
                onSourceChange={(next) => {
                  draft.update((current) => changeSourceLocale(current, next));
                  setTextLocale(next);
                }}
                onTextLocaleChange={setTextLocale}
                onTranslate={async (scope) => {
                  if (await draft.translate(scope)) setTextLocale(otherLocale(content.sourceLocale));
                }}
                sourceLocale={content.sourceLocale}
                textLocale={textLocale}
              />
            ) : null}
            <TripperProfileEditorStep
              blogHref={admin ? undefined : pathForLocale(locale, "/dashboard/tripper/blog")}
              content={content}
              copy={copy}
              locale={locale}
              onChange={draft.update}
              onFile={intakeFile}
              onPreview={() => setOpenDialog("preview")}
              onSlugInput={setTypedSlug}
              onSlugSave={handleSlugSave}
              slug={slug}
              step={step}
              stories={stories}
              textLocale={textLocale}
              typedSlug={typedSlug}
            />
          </fieldset>
          <ProfileEditorFooterNav
            canSubmit={canSubmit}
            copy={admin ? { ...copy.footer, review: admin.copy.publish.cta } : copy.footer}
            nextStep={nextStep ? copy.nav.steps[nextStep].title : null}
            onNext={() => (nextStep ? goTo(nextStep) : handleSubmit())}
            onPrevious={() => goTo(TRIPPER_PROFILE_STEPS[Math.max(0, stepIndex - 1)]!.id)}
            stepIndex={stepIndex}
            totalSteps={TRIPPER_PROFILE_STEPS.length}
          />
        </div>

        {isWide ? (
          <div className="flex flex-col gap-8 xl:sticky xl:top-36 xl:self-start">
            <ProfilePreviewPanel
              {...previewProps}
              onExpand={() => setOpenDialog("preview")}
              slug={slug}
              step={step}
              stepTitle={copy.nav.steps[step].title}
            />
            <ProfileEditorAside activeStep={step} copy={copy.aside} />
          </div>
        ) : null}
      </div>

      {openDialog === "preview" ? (
        <ProfilePreviewModal {...previewProps} onClose={() => setOpenDialog(null)} />
      ) : null}
      {admin && userId && (openDialog === "publish" || openDialog === "requestChanges") ? (
        <ProfileDecisionModal
          {...admin}
          decision={openDialog}
          hasUnsentChanges={hasUnsentChanges}
          onClose={() => setOpenDialog(null)}
          onStore={draft.storeForDecision}
          userId={userId}
          waitingVersionId={initial.waitingVersionId}
        />
      ) : null}
      <ProfileEditorSubmitModal
        copy={copy.submitModal}
        onConfirm={async () => {
          await draft.submit();
          setOpenDialog(null);
        }}
        onOpenChange={(open) => setOpenDialog(open ? "submit" : null)}
        open={openDialog === "submit"}
      />
    </div>
  );
}
