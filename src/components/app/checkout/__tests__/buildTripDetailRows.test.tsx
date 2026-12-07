import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { buildTripDetailRows } from "@/components/app/checkout/buildTripDetailRows";
import type { TripDetailRowsTrip } from "@/types/Checkout";

const trip: TripDetailRowsTrip = {
  type: "couple",
  level: "essenza",
  nights: 2,
  climate: "warm",
  accommodationType: "hotel-style",
};

function filtersRow(dict: Dictionary, overrides: Partial<TripDetailRowsTrip> = {}) {
  const rows = buildTripDetailRows({
    copy: dict,
    locale: "es",
    showAddonPrices: true,
    trip: { ...trip, ...overrides },
  });
  const row = rows.find((r) => r.id === "filters")!;
  return { label: row.label, text: renderToStaticMarkup(<>{row.value}</>) };
}

describe("buildTripDetailRows filters", () => {
  it("lists the accommodation type with the journey summary's label, in both locales", () => {
    const esRow = filtersRow(es as unknown as Dictionary);
    expect(esRow.text).toContain("Alojamiento: Hotel Style");
    expect(esRow.label).toContain("2");
    expect(filtersRow(en as unknown as Dictionary).text).toContain("Accommodation: Hotel Style");
  });

  it("omits accommodation when it is 'any' or missing", () => {
    for (const accommodationType of ["any", null, undefined]) {
      const row = filtersRow(es as unknown as Dictionary, { accommodationType });
      expect(row.text).not.toContain("Alojamiento");
      expect(row.label).toContain("1");
    }
  });
});
