"use client";

import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { issueField, issueStep } from "@/lib/tripper-profile/progress";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import type { TripperProfileIssue } from "@/types/tripperProfile";

interface ProfileEditorProblemsProps {
  copy: TripperProfileEditorDict["issues"];
  issues: TripperProfileIssue[];
  onSelect: (issue: TripperProfileIssue) => void;
  stepCopy: TripperProfileEditorDict["nav"]["steps"];
  title: string;
}

/** What to fix before saving or submitting; each line opens its field. */
export function ProfileEditorProblems({ copy, issues, onSelect, stepCopy, title }: ProfileEditorProblemsProps) {
  const byMessage = new Map<string, TripperProfileIssue>();
  for (const issue of issues) {
    const message =
      issue.code === "too_long"
        ? interpolateTemplate(copy.tooLong, { step: stepCopy[issueStep(issue)].title })
        : copy.fields[issueField(issue)];
    if (!byMessage.has(message)) byMessage.set(message, issue);
  }

  return (
    <section
      className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-ink"
      data-component="ProfileEditorProblems"
      role="alert"
    >
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2">
        {[...byMessage].map(([message, issue]) => (
          <li key={message}>
            <button
              className="min-h-11 text-left text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              onClick={() => onSelect(issue)}
              type="button"
            >
              {message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
