import type { TripperProfileContent } from "@/types/tripperProfile";

/** Someone saved a newer draft than the one on screen; nothing was overwritten. */
export class TripperProfileConflictError extends Error {
  constructor() {
    super("draft_conflict");
    this.name = "TripperProfileConflictError";
  }
}

/** Saves from the browser. `revision` is the one the editor loaded or last saved; returns the new one. */
export async function saveTripperProfileDraft(
  userId: string,
  content: TripperProfileContent,
  revision: number,
): Promise<number> {
  const response = await fetch(`/api/tripper-profiles/${encodeURIComponent(userId)}`, {
    body: JSON.stringify({ content, revision }),
    headers: { "Content-Type": "application/json" },
    method: "PUT",
  });
  if (response.status === 409) throw new TripperProfileConflictError();
  if (!response.ok) throw new Error("save_failed");
  const saved: { revision: number } = await response.json();
  return saved.revision;
}
