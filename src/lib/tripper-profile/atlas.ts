import { WORLD_MAP_SIZE, groupPlacesByCountry } from "@/lib/helpers/tripperPublicProfile";
import { normalizeWords } from "@/lib/tripper-profile/suggestions";
import type { TripperProfilePlace, TripperProfileStoryOption } from "@/types/tripper";
import type { TripperProfileAtlasPlace } from "@/types/tripperProfile";

export interface AtlasPoint {
  x: number;
  y: number;
}

export interface AtlasCamera extends AtlasPoint {
  /** Zoom; 1 shows the whole world. */
  k: number;
}

/** `/maps/world-110m.json`: positions are in the units of `WORLD_MAP_SIZE`. */
export interface WorldMapData {
  /** By ISO alpha-2 code. Countries too small for an outline have no `box`. */
  countries: Record<string, { box?: [number, number, number, number]; center: [number, number] }>;
  paths: { d: string; id: string }[];
}

export const ATLAS_MAX_ZOOM = 8;
export const ATLAS_HOME: AtlasCamera = { k: 1, x: WORLD_MAP_SIZE.width / 2, y: WORLD_MAP_SIZE.height / 2 };

const cityKey = (city?: string) => normalizeWords(city ?? "");

/**
 * The visited places, by country, with the articles about each one. Articles
 * about a visited country, or about a city of it that is not listed, go under
 * the whole country so none is lost.
 */
export function atlasPlaces(
  places: TripperProfilePlace[],
  stories: TripperProfileStoryOption[],
): TripperProfileAtlasPlace[] {
  const wholeCountries = new Map<string, TripperProfileAtlasPlace>();
  for (const { countryCode, places: inCountry } of groupPlacesByCountry(places)) {
    const cities = new Set(inCountry.map(({ city }) => cityKey(city)));
    const unlisted = stories.filter((story) =>
      story.destinations?.some((to) => to.countryCode === countryCode && !(to.city && cities.has(cityKey(to.city)))),
    );
    if (unlisted.length > 0 && !cities.has("")) {
      wholeCountries.set(countryCode, {
        countryCode,
        id: `country-${countryCode}`,
        isLocalExpert: false,
        stories: unlisted,
      });
    }
  }

  const lastOf = new Map(places.map((place) => [place.countryCode, place.id]));
  return places.flatMap((place) => {
    const listed = new Set(
      places.filter(({ countryCode }) => countryCode === place.countryCode).map(({ city }) => cityKey(city)),
    );
    const own = stories.filter((story) =>
      story.destinations?.some((to) => {
        if (to.countryCode !== place.countryCode) return false;
        return place.city ? cityKey(to.city) === cityKey(place.city) : !to.city || !listed.has(cityKey(to.city));
      }),
    );
    const extra = lastOf.get(place.countryCode) === place.id ? wholeCountries.get(place.countryCode) : undefined;
    return [{ ...place, stories: own }, ...(extra ? [extra] : [])];
  });
}

/** Moves overlapping numbers apart (e.g. Argentina and Chile) so all of them can be read. */
export function separateMarkers<Marker extends AtlasPoint>(markers: Marker[], spacing: number): Marker[] {
  const moved = markers.map((marker) => ({ ...marker }));
  for (let pass = 0; pass < 60; pass += 1) {
    let isSettled = true;
    moved.forEach((a, i) => {
      moved.slice(i + 1).forEach((b, offset) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= spacing - 0.5) return;
        isSettled = false;
        // Two numbers on the same spot need a direction of their own.
        const angle = distance === 0 ? i + offset : Math.atan2(dy, dx);
        const push = (spacing - distance) / 2;
        a.x -= Math.cos(angle) * push;
        a.y -= Math.sin(angle) * push;
        b.x += Math.cos(angle) * push;
        b.y += Math.sin(angle) * push;
      });
    });
    if (isSettled) break;
  }
  return moved;
}

/** Frames a country: its outline, or a close view of its position when it has none. */
export function countryCamera(country: WorldMapData["countries"][string] | undefined): AtlasCamera {
  if (!country) return ATLAS_HOME;
  if (!country.box) return { k: ATLAS_MAX_ZOOM, x: country.center[0], y: country.center[1] };
  const [left, top, right, bottom] = country.box;
  const margin = 1.25;
  return {
    k: Math.min(
      ATLAS_MAX_ZOOM,
      Math.max(1, Math.min(WORLD_MAP_SIZE.width / ((right - left) * margin), WORLD_MAP_SIZE.height / ((bottom - top) * margin))),
    ),
    x: (left + right) / 2,
    y: (top + bottom) / 2,
  };
}

let mapDataPromise: Promise<WorldMapData> | null = null;

/** Fetches the country outlines once per page and shares them between maps. */
export function loadWorldMap(): Promise<WorldMapData> {
  mapDataPromise ??= fetch("/maps/world-110m.json")
    .then((response) => {
      if (!response.ok) throw new Error(`world map ${response.status}`);
      return response.json() as Promise<WorldMapData>;
    })
    .catch((error) => {
      mapDataPromise = null;
      throw error;
    });
  return mapDataPromise;
}
