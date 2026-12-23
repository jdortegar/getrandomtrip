/**
 * Whether Trippers can open `/dashboard/tripper/profile`. Closed on
 * every deployed site until the public profile shows what is published. Open on
 * a local dev server, for review.
 */
export const TRIPPER_PROFILE_EDITOR_OPEN: boolean = process.env.NODE_ENV === "development";
