import { NextResponse } from "next/server";
import { isIsoCountryCode } from "@/lib/geo/countryOptions";
import {
  AVOID_CITY_SCOPES,
  type AvoidCityScope,
} from "@/lib/helpers/avoid-cities";
import { getAvoidCitySuggestions } from "@/lib/server/avoidCitySuggestions";

/**
 * Public. Only known country codes and scopes are accepted, which bounds how
 * many AI generations can ever be triggered and keeps free text out of prompts.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country");
  const scope = searchParams.get("scope") as AvoidCityScope;

  if (!isIsoCountryCode(country) || !AVOID_CITY_SCOPES.includes(scope)) {
    return NextResponse.json(
      { error: "valid country and scope are required" },
      { status: 400 },
    );
  }

  const cities = await getAvoidCitySuggestions(country, scope);
  return NextResponse.json(
    { cities: cities ?? [] },
    { headers: { "Cache-Control": "no-store" } },
  );
}
