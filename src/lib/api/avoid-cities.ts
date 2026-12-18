import type { AvoidCity, AvoidCityScope } from "@/lib/helpers/avoid-cities";

/** Suggested cities for an origin country; empty when unavailable. */
export async function fetchAvoidCities(
  countryCode: string,
  scope: AvoidCityScope,
): Promise<AvoidCity[]> {
  try {
    const res = await fetch(
      `/api/geo/avoid-cities?country=${countryCode}&scope=${scope}`,
    );
    if (!res.ok) throw new Error(`avoid-cities request failed: ${res.status}`);
    const data: { cities: AvoidCity[] } = await res.json();
    return data.cities;
  } catch (error) {
    console.warn("Failed to fetch avoid-city suggestions:", error);
    return [];
  }
}
