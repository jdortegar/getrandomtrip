import type {
  TripperProfileAffinity,
  TripperProfileMediaProvider,
  TripperProfilePlace,
} from "@/types/tripper";

export const TRIPPER_PROFILE_AFFINITIES: TripperProfileAffinity[] = [
  "backRoads",
  "localTables",
  "slowTravel",
  "natureMountains",
  "designCulture",
  "cityLife",
  "seaCoast",
  "outdoorAdventure",
  "wellnessPause",
  "travelPhotography",
  "winesWineries",
  "localEncounters",
  "historyTradition",
  "responsibleTravel",
  "musicFestivals",
  "roadTrips",
  "hikesTrails",
];

/** Providers offered in the "what do you want to add?" select, in order. */
export const TRIPPER_PROFILE_MEDIA_PROVIDERS: TripperProfileMediaProvider[] = [
  "youtube",
  "instagram",
  "tiktok",
  "upload",
];

const MEDIA_URL_PATTERNS: Record<Exclude<TripperProfileMediaProvider, "upload">, RegExp> = {
  instagram: /^https:\/\/(www\.)?instagram\.com\/(p|reel|reels)\/[\w-]+/i,
  tiktok: /^https:\/\/(www\.)?tiktok\.com\/@[\w.-]+\/video\/\d+/i,
  youtube:
    /^https:\/\/((www|m)\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{6,}/i,
};

function hasText(value: string | undefined): boolean {
  return (value ?? "").trim().length > 0;
}

/** Uploads are validated by file type; external providers need a public post URL. */
export function isValidMediaUrl(
  provider: TripperProfileMediaProvider,
  url: string,
): boolean {
  if (provider === "upload") return hasText(url);
  return MEDIA_URL_PATTERNS[provider].test(url.trim());
}

/** Returns a copy with the item at `index` swapped one slot up (-1) or down (+1). */
export function moveListItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list;
  }
  const next = [...list];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Same country + city (case-insensitive) counts as the same place. */
export function hasProfilePlace(
  places: Pick<TripperProfilePlace, "city" | "countryCode">[],
  countryCode: string,
  city: string | undefined,
): boolean {
  const key = (city ?? "").trim().toLowerCase();
  return places.some(
    (place) =>
      place.countryCode === countryCode &&
      (place.city ?? "").trim().toLowerCase() === key,
  );
}

export function createProfileItemId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${prefix}-${random}`;
}
