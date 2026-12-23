import type { TripperProfileStepId, TripperProfileStepProgress } from "@/types/tripper";
import type { TripperProfileContent, TripperProfileIssue } from "@/types/tripperProfile";

/** Editor steps in display order; a profile can be submitted without the optional ones. */
export const TRIPPER_PROFILE_STEPS: { essential: boolean; id: TripperProfileStepId }[] = [
  { essential: true, id: "identity" },
  { essential: true, id: "travelerTypes" },
  { essential: true, id: "perspective" },
  { essential: false, id: "atlas" },
  { essential: false, id: "media" },
  { essential: false, id: "stories" },
];

/** Fields a problem can point at; each has its message in the dictionary. */
const STEP_BY_FIELD = {
  affinities: "perspective",
  archetype: "identity",
  bioBody: "perspective",
  bioLead: "perspective",
  bioMore: "perspective",
  bioTitle: "perspective",
  city: "identity",
  countryCode: "identity",
  cover: "identity",
  featuredStoryIds: "stories",
  gallery: "media",
  headline: "identity",
  linkedinUrl: "media",
  mediaItems: "media",
  name: "identity",
  places: "atlas",
  portrait: "identity",
  travelTypes: "travelerTypes",
  websiteUrl: "media",
} as const satisfies Record<string, TripperProfileStepId>;

export type TripperProfileIssueField = keyof typeof STEP_BY_FIELD;

const BIO_FIELDS: Record<string, TripperProfileIssueField> = {
  body: "bioBody",
  lead: "bioLead",
  more: "bioMore",
  title: "bioTitle",
};

/** The field that has the problem. `name` when the server names one the editor does not know. */
export function issueField({ path }: TripperProfileIssue): TripperProfileIssueField {
  const [root = "", child = ""] = path.split(".");
  const field = root === "bio" ? BIO_FIELDS[child] : root;
  return field && field in STEP_BY_FIELD ? (field as TripperProfileIssueField) : "name";
}

/** The step where the problem is fixed. */
export function issueStep(issue: TripperProfileIssue): TripperProfileStepId {
  return STEP_BY_FIELD[issueField(issue)];
}

function hasContent(step: TripperProfileStepId, content: TripperProfileContent): boolean {
  switch (step) {
    case "atlas":
      return content.places.length > 0;
    case "media":
      return content.mediaItems.some((item) => item.isVisible) || content.gallery.length > 0;
    case "stories":
      return content.featuredStoryIds.length > 0;
    default:
      return true;
  }
}

/**
 * A required step is complete when it has no problems. An optional one also
 * needs content, or the Tripper to have gone past it (`reviewed`).
 */
export function getProfileProgress(
  content: TripperProfileContent,
  issues: TripperProfileIssue[],
  reviewed: ReadonlySet<TripperProfileStepId>,
): TripperProfileStepProgress[] {
  const withIssues = new Set(issues.map(issueStep));
  return TRIPPER_PROFILE_STEPS.map((step) => ({
    ...step,
    complete:
      !withIssues.has(step.id) &&
      (step.essential || reviewed.has(step.id) || hasContent(step.id, content)),
  }));
}
