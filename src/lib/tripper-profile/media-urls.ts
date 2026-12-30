/** Upload features only the profile upload endpoint may write to or delete from. */
export const PROFILE_IMAGE_FEATURE = "tripper-profile";
export const PROFILE_VIDEO_FEATURE = "tripper-profile-video";
export const PROFILE_PARTS_FEATURE = "tripper-profile-parts";

const RESERVED_FEATURES = new Set([
  PROFILE_IMAGE_FEATURE,
  PROFILE_PARTS_FEATURE,
  PROFILE_VIDEO_FEATURE,
]);

/**
 * The general upload endpoint must refuse these: its checks are looser, and
 * deleting a file would change a copy that was already submitted.
 */
export function isReservedProfileFeature(feature: string): boolean {
  return RESERVED_FEATURES.has(feature);
}

/** True when `url` is a file the profile upload endpoint stored for `ownerId`. */
export function isProfileUploadUrl(
  url: string,
  ownerId: string,
  kind: "image" | "video",
): boolean {
  const feature = kind === "image" ? PROFILE_IMAGE_FEATURE : PROFILE_VIDEO_FEATURE;
  const prefix = `/api/upload/${ownerId}/${feature}/`;
  return url.startsWith(prefix) && /^[a-zA-Z0-9-]+\.[a-z0-9]+$/.test(url.slice(prefix.length));
}
