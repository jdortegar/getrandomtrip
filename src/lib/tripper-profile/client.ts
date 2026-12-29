import { PROFILE_UPLOAD_PART_BYTES } from "@/lib/constants/TRIPPER_PROFILE_LIMITS";
import type { TripperSlugIssue } from "@/lib/tripper/slug.server";
import type { TripperProfileContent, TripperProfileDraftResponse, TripperProfileIssue } from "@/types/tripperProfile";

/** Someone saved a newer draft than the one on screen; nothing was overwritten. */
export class TripperProfileConflictError extends Error {
  constructor() {
    super("draft_conflict");
    this.name = "TripperProfileConflictError";
  }
}

/** The profile waits for review, so its owner cannot change it. */
export class TripperProfileInReviewError extends Error {
  constructor() {
    super("profile_in_review");
    this.name = "TripperProfileInReviewError";
  }
}

/** The server refused some fields: a limit or a link on save, a missing one on submit. */
export class TripperProfileIssuesError extends Error {
  constructor(readonly issues: TripperProfileIssue[]) {
    super("profile_issues");
    this.name = "TripperProfileIssuesError";
  }
}

/** The public URL is not valid or belongs to someone else. */
export class TripperProfileSlugError extends Error {
  constructor(readonly issue: TripperSlugIssue) {
    super(issue);
    this.name = "TripperProfileSlugError";
  }
}

const profileUrl = (userId: string) => `/api/tripper-profiles/${encodeURIComponent(userId)}`;

function sendJson(url: string, method: "POST" | "PUT", body: unknown): Promise<Response> {
  return fetch(url, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method,
  });
}

async function assertAccepted(response: Response, failure: string): Promise<void> {
  if (response.status === 409) throw new TripperProfileConflictError();
  if (response.status === 423) throw new TripperProfileInReviewError();
  if (response.status === 422) {
    const body: { issues?: TripperProfileIssue[] } = await response.json();
    throw new TripperProfileIssuesError(body.issues ?? []);
  }
  if (!response.ok) throw new Error(failure);
}

/** `revision` is the one the editor loaded or last saved; returns the new one. */
export async function saveTripperProfileDraft(
  userId: string,
  content: TripperProfileContent,
  revision: number,
): Promise<number> {
  const response = await sendJson(profileUrl(userId), "PUT", { content, revision });
  await assertAccepted(response, "save_failed");
  const saved: { revision: number } = await response.json();
  return saved.revision;
}

/** Sends the saved draft for review; `revision` must be the one on screen. */
export async function submitTripperProfile(userId: string, revision: number): Promise<void> {
  const response = await sendJson(`${profileUrl(userId)}/submit`, "POST", { revision });
  await assertAccepted(response, "submit_failed");
}

/** Takes the profile out of review. Returns the draft to go on from. */
export async function withdrawTripperProfile(userId: string): Promise<TripperProfileDraftResponse> {
  const response = await fetch(`${profileUrl(userId)}/submit`, { method: "DELETE" });
  await assertAccepted(response, "withdraw_failed");
  return response.json();
}

/** Only for admins. `waitingVersionId` is the version in review on screen, or null. */
export async function publishTripperProfile(
  userId: string,
  input: { note: string; revision: number; waitingVersionId: string | null },
): Promise<void> {
  const response = await sendJson(`/api/admin/tripper-profiles/${encodeURIComponent(userId)}/publish`, "POST", input);
  await assertAccepted(response, "publish_failed");
}

/** Only for admins: sends the version in review back to the Tripper. */
export async function requestTripperProfileChanges(versionId: string, note: string): Promise<void> {
  const url = `/api/admin/tripper-profiles/versions/${encodeURIComponent(versionId)}/request-changes`;
  await assertAccepted(await sendJson(url, "POST", { note }), "request_changes_failed");
}

/** Stores a photo or a video and returns its address. Large files travel in parts. */
export async function uploadTripperProfileFile(
  userId: string,
  file: File,
  kind: "image" | "video",
): Promise<string> {
  const url = `${profileUrl(userId)}/uploads/${crypto.randomUUID()}`;
  const parts = Math.max(1, Math.ceil(file.size / PROFILE_UPLOAD_PART_BYTES));
  for (let part = 0; part < parts; part += 1) {
    const start = part * PROFILE_UPLOAD_PART_BYTES;
    const response = await fetch(`${url}?part=${part}`, {
      body: file.slice(start, start + PROFILE_UPLOAD_PART_BYTES),
      method: "PUT",
    });
    if (!response.ok) throw new Error("upload_failed");
  }
  const response = await sendJson(url, "POST", { kind, parts });
  if (!response.ok) throw new Error("upload_failed");
  const stored: { url: string } = await response.json();
  return stored.url;
}

/** Applies at once, without review. Returns the address that was saved. */
export async function changeTripperProfileUrl(userId: string, slug: string): Promise<string> {
  const response = await sendJson(`${profileUrl(userId)}/url`, "PUT", { slug });
  if (response.status === 400 || response.status === 409) {
    const { error }: { error: TripperSlugIssue } = await response.json();
    throw new TripperProfileSlugError(error);
  }
  if (!response.ok) throw new Error("url_failed");
  const saved: { slug: string } = await response.json();
  return saved.slug;
}
