"use client";

import { useOptimisticQuerySync } from "@/hooks/useQuerySync";
import { useJourneySearchParams } from "@/hooks/useJourneySearchParams";
import { useStore } from "@/store/store";
import { countOptionalFilters } from "@/lib/helpers/journey";
import { useRouter } from "next/navigation";
import AvoidGrid, { type AvoidGridLabels } from "./avoid/AvoidGrid";

const calculateFilterCost = (filterCount: number): number => {
  if (filterCount <= 1) return 0;
  if (filterCount <= 3) return (filterCount - 1) * 18;
  return 1 * 0 + 2 * 18 + (filterCount - 3) * 25;
};

interface FiltersTabProps {
  avoidGridLabels: AvoidGridLabels;
}

export default function FiltersTab({ avoidGridLabels }: FiltersTabProps) {
  const router = useRouter();
  const { searchParams, updateQuery } = useOptimisticQuerySync();
  const { avoidDestinations } = useJourneySearchParams(searchParams);
  const {
    filters,
    setPartial,
    basePriceUsd,
    logistics,
    _tripperExperienceDestinations,
  } = useStore();
  const originCity = searchParams.get("originCity") ?? "";
  const originCountry = searchParams.get("originCountry") ?? "";
  const experience = searchParams.get("experience") ?? undefined;

  const avoidCount = avoidDestinations.length;

  const handleFilterChange = <K extends keyof typeof filters>(
    key: K,
    value: (typeof filters)[K],
  ) => {
    const newFilters = { ...filters, [key]: value };

    const optionalFilterCount = countOptionalFilters(newFilters, avoidCount);
    const newFilterCost = calculateFilterCost(optionalFilterCount);
    const newTotalPerPax = basePriceUsd + newFilterCost / logistics.pax;

    setPartial({
      filters: newFilters,
      filtersCostUsd: newFilterCost,
      totalPerPaxUsd: newTotalPerPax,
    });
  };

  const handleContinue = () => {
    // journey/add-ons page was removed; continue flow from checkout or package flow
    console.log("Continuing to add-ons...");
  };

  return (
    <div className="space-y-6" data-component="FiltersTab">
      <div>
        <h2 className="text-2xl font-bold">Filtros Premium (Opcional)</h2>
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg mt-2 text-sm text-blue-800">
          <p>
            Tu primer filtro opcional es gratis. 2–3 filtros: USD 18 c/u. 4+
            filtros: USD 25 c/u.
          </p>
          <p className="font-semibold mt-1">
            Transporte no suma costo (es obligatorio). ‘Destinos a evitar’
            cuenta como un filtro total.
          </p>
        </div>
      </div>

      {/* Other filters will go here */}

      <AvoidGrid
        avoidDestinations={avoidDestinations}
        experienceLevel={experience}
        labels={avoidGridLabels}
        onAvoidDestinationsChange={(cities) =>
          updateQuery({ avoidDestinations: cities })
        }
        originCity={originCity}
        originCountry={originCountry}
        tripperExperienceDestinations={_tripperExperienceDestinations}
      />

      <div className="flex justify-end pt-4">
        <button
          onClick={handleContinue}
          className="btn btn-primary bg-terracotta-600 hover:bg-terracotta-700 text-white"
        >
          Continuar a Add-ons
        </button>
      </div>
    </div>
  );
}
