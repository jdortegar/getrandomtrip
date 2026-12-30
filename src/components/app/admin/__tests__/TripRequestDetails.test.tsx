import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { AdminTripRequest } from "@/lib/admin/types";
import { TripRequestDetails } from "../TripRequestDetails";

const trip: AdminTripRequest = {
  accommodationType: "any",
  actualDestination: null,
  addons: [],
  arrivePref: "any",
  avoidDestinations: [],
  climate: "any",
  completedAt: null,
  createdAt: "2026-09-27T12:00:00.000Z",
  customerFeedback: null,
  customerRating: null,
  departPref: "any",
  destinationRevealedAt: null,
  endDate: "2026-10-04T00:00:00.000Z",
  excuseKey: null,
  refineDetails: [],
  experience: null,
  experienceId: null,
  from: "admin",
  id: "trip-1",
  level: "xsed",
  maxTravelTime: "no-limit",
  nights: 1,
  originCity: "Buenos Aires",
  originCountry: "Argentina",
  pax: 2,
  paxDetails: null,
  payment: null,
  startDate: "2026-10-03T00:00:00.000Z",
  status: "CONFIRMED",
  transport: "plane",
  tripperId: null,
  tripPhotos: null,
  type: "xsed",
  updatedAt: "2026-09-27T12:00:00.000Z",
  user: { email: "ana@example.com", id: "user-1", locale: null, name: "Ana" },
};

describe("TripRequestDetails calendar dates", () => {
  it.each([
    ["en", "Oct 3, 2026 — Oct 4, 2026"],
    ["es", "3 oct 2026 — 4 oct 2026"],
  ])("preserves departure and return dates in %s", (locale, expected) => {
    const html = renderToStaticMarkup(
      <TripRequestDetails
        labels={en.adminTripEditModal.details}
        locale={locale}
        ownCarLabel="Own car"
        transportLabels={en.journey.detailsStep.transportSelector}
        trip={trip}
      />,
    );
    expect(html).toContain(expected);
  });

  it("preserves placeholders for missing dates", () => {
    const html = renderToStaticMarkup(
      <TripRequestDetails
        labels={en.adminTripEditModal.details}
        locale="es"
        ownCarLabel="Auto propio"
        transportLabels={en.journey.detailsStep.transportSelector}
        trip={{ ...trip, startDate: null, endDate: null }}
      />,
    );
    expect(html).toContain("— — —");
  });
});

describe("TripRequestDetails transport", () => {
  it.each([
    ["en", en, "Own car"],
    ["es", es, "Auto propio"],
  ] as const)("shows own-car transport for stale and canonical XSED in %s", (locale, dictionary, expected) => {
    for (const transport of ["plane", "own-car"]) {
      const html = renderToStaticMarkup(<TripRequestDetails
        labels={dictionary.adminTripEditModal.details}
        locale={locale}
        ownCarLabel={dictionary.tripTransport.ownCar}
        transportLabels={dictionary.journey.detailsStep.transportSelector}
        trip={{ ...trip, level: "family", transport }}
      />);
      expect(html).toContain(expected);
      expect(html).not.toContain(">plane<");
      expect(html).not.toContain(">own-car<");
    }
  });

  it("preserves regular journey transport", () => {
    const html = renderToStaticMarkup(<TripRequestDetails
      labels={en.adminTripEditModal.details}
      locale="en"
      ownCarLabel="Own car"
      transportLabels={en.journey.detailsStep.transportSelector}
      trip={{ ...trip, type: "couple", level: "essenza", transport: "train" }}
    />);
    expect(html).toContain(">Train<");
    expect(html).not.toContain("Own car");
  });
});

describe("TripRequestDetails transport ranking", () => {
  it.each([
    [["train", "plane"], "train", "1. Tren · 2. Avión"],
    [[], "any", "Cualquier transporte"],
  ])("shows planners the ranking %j", (transportPreferences, transport, expected) => {
    const html = renderToStaticMarkup(<TripRequestDetails
      labels={es.adminTripEditModal.details}
      locale="es"
      ownCarLabel="Auto propio"
      transportLabels={es.journey.detailsStep.transportSelector}
      trip={{ ...trip, type: "couple", level: "essenza", transport, transportPreferences }}
    />);
    expect(html).toContain(`>${expected}<`);
  });
});

describe("TripRequestDetails excuse", () => {
  const render = (
    locale: "en" | "es",
    overrides: Partial<Parameters<typeof TripRequestDetails>[0]["trip"]>,
  ) => {
    const dictionary = locale === "en" ? en : es;
    return renderToStaticMarkup(
      <TripRequestDetails
        labels={dictionary.adminTripEditModal.details}
        localizedExcuses={dictionary.journey.excuses}
        localizedRefineOptions={dictionary.journey.refineDetailOptions}
        locale={locale}
        ownCarLabel={dictionary.tripTransport.ownCar}
        transportLabels={dictionary.journey.detailsStep.transportSelector}
        trip={{ ...trip, type: "solo", level: "essenza", ...overrides }}
      />,
    );
  };

  it.each(["en", "es"] as const)("shows the localized excuse and refine details in %s", (locale) => {
    const dictionary = locale === "en" ? en : es;
    const html = render(locale, {
      excuseKey: "solo-get-lost",
      refineDetails: ["sl-gl-naturaleza-silenciosa", "sl-gl-digital-detox"],
    });
    const option = dictionary.journey.refineDetailOptions.solo["solo-get-lost"];
    expect(html).toContain(dictionary.adminTripEditModal.details.excuse);
    expect(html).toContain(dictionary.journey.excuses[0].title);
    expect(html).toContain(dictionary.adminTripEditModal.details.refineDetails);
    expect(html).toContain(option[0].label);
    expect(html).toContain(option[1].label);
  });

  it("resolves the xsed traveler type from level", () => {
    const html = render("en", {
      type: "xsed",
      level: "family",
      excuseKey: "family-adventure",
      refineDetails: [],
    });
    expect(html).toContain(en.adminTripEditModal.details.excuse);
    expect(html).not.toContain(en.adminTripEditModal.details.refineDetails);
  });

  it("omits both rows for legacy trips without an excuse", () => {
    const html = render("en", {});
    expect(html).not.toContain(en.adminTripEditModal.details.excuse);
    expect(html).not.toContain(en.adminTripEditModal.details.refineDetails);
  });
});

describe("TripRequestDetails preferences", () => {
  /** Label/value pairs in the order the panel shows them. */
  const rows = (locale: "en" | "es", overrides: Partial<AdminTripRequest>) => {
    const dictionary = locale === "en" ? en : es;
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
      <TripRequestDetails
        labels={dictionary.adminTripEditModal.details}
        localizedAddons={dictionary.journey.addons}
        localizedFilters={dictionary.journey.preferencesStep.filterOptions}
        locale={locale}
        ownCarLabel={dictionary.tripTransport.ownCar}
        transportLabels={dictionary.journey.detailsStep.transportSelector}
        trip={{ ...trip, type: "couple", level: "essenza", ...overrides }}
      />,
    );
    return Array.from(
      container.querySelectorAll('[data-component="TripRequestDetails"] > div'),
    ).map((row) => Array.from(row.children).map((cell) => cell.textContent));
  };

  it.each([
    ["en", ["Warm", "Hotel Style", "Up to 5h", "Morning", "Night"], "Travel Insurance, Seat selection ×2"],
    ["es", ["Cálido", "Hotel Style", "Hasta 5h", "Mañana", "Noche"], "Seguro de Viaje, Selección de asiento ×2"],
  ] as const)("shows filters, avoided destinations and add-ons in %s", (locale, values, addons) => {
    const dictionary = locale === "en" ? en : es;
    const filters = dictionary.journey.preferencesStep.filterOptions;
    const labels = dictionary.adminTripEditModal.details;
    expect(
      rows(locale, {
        accommodationType: "hotel-style",
        addons: [{ id: "travel-ins-basic", qty: 1 }, { id: "seat-select", qty: 2 }],
        arrivePref: "night",
        avoidDestinations: ["Rosario", "Mar del Plata"],
        climate: "warm",
        departPref: "morning",
        maxTravelTime: "5h",
      }),
    ).toEqual(
      expect.arrayContaining([
        [labels.avoidDestinations, "Rosario, Mar del Plata"],
        [filters.climate.label, values[0]],
        [filters.accommodationType.label, values[1]],
        [filters.maxTravelTime.label, values[2]],
        [filters.departPref.label, values[3]],
        [filters.arrivePref.label, values[4]],
        [labels.addons, addons],
      ]),
    );
  });

  it.each([["en", "None"], ["es", "Ninguno"]] as const)(
    "says so in %s when there are no exclusions or add-ons",
    (locale, none) => {
      const labels = (locale === "en" ? en : es).adminTripEditModal.details;
      expect(rows(locale, { addons: null, avoidDestinations: [] })).toEqual(
        expect.arrayContaining([[labels.avoidDestinations, none], [labels.addons, none]]),
      );
    },
  );

  it("keeps an add-on that left the catalog visible", () => {
    expect(rows("en", { addons: [{ id: "retired-addon", qty: 1 }] })).toEqual(
      expect.arrayContaining([[en.adminTripEditModal.details.addons, "retired-addon"]]),
    );
  });
});
