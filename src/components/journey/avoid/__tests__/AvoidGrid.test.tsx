import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import AvoidGrid from "../AvoidGrid";


(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "en" }),
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/api/unsplash", () => ({ getCityImage: async () => null }));

const labels = {
  loading: "Cargando ciudades...",
  empty: "No hay sugerencias de destinos para esta ruta",
  otherDestinationsButton: "Otros destinos",
  searchModal: {
    addButton: "Agregar",
    cancelButton: "Cancelar",
    saveDestinationsButton: "Guardar",
    searchPlaceholder: "Search city...",
    selectedCountTemplate: "{count} seleccionados",
    selectedDestinationsHeading: "Seleccionados",
    title: "Buscar",
  },
};

async function renderGrid(props: {
  experienceLevel: string;
  originCity?: string;
  originCountry?: string;
}) {
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <AvoidGrid
        avoidDestinations={[]}
        labels={labels}
        onAvoidDestinationsChange={() => {}}
        showImages={false}
        {...props}
      />,
    );
  });
  const text = container.textContent ?? "";
  act(() => root.unmount());
  return text;
}

describe("AvoidGrid", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the suggested cities for an origin outside the Americas, without the origin city", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        cities: [
          { countryCode: "AU", en: "Sydney", es: "Sídney" },
          { countryCode: "AU", en: "Melbourne", es: "Melbourne" },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const text = await renderGrid({
      experienceLevel: "essenza",
      originCity: "Sydney",
      originCountry: "Australia",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/geo/avoid-cities?country=AU&scope=national",
    );
    expect(text).toContain("Melbourne");
    expect(text).not.toContain("Sydney");
  });

  it("shows popular cities when the request fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const text = await renderGrid({
      experienceLevel: "bivouac",
      originCity: "Auckland",
      originCountry: "New Zealand",
    });
    expect(text).toContain("Paris");
    expect(text).not.toContain(labels.empty);
  });

  it("shows popular cities without a request when the origin is unknown", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const text = await renderGrid({ experienceLevel: "essenza" });
    expect(text).toContain("Paris");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
