"use client";

import {
  Check,
  Cloud,
  Info,
  Snowflake,
  Sparkle,
  Sun,
  Thermometer,
} from "lucide-react";
import AvoidGrid from "@/components/journey/avoid/AvoidGrid";
import Chip from "@/components/Chip";
import { cn } from "@/lib/utils";

export interface FilterOption {
  key: string;
  label: string;
  /** When set, an info icon is shown and hover displays this tooltip. */
  tooltip?: string;
}

interface FilterSegProps {
  onChange: (value: string) => void;
  options: FilterOption[];
  value: string | undefined;
}

function FilterSeg({ onChange, options, value }: FilterSegProps) {
  return (
    <div className="inline-flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = value === opt.key;
        return (
        <div className="group relative inline-flex" key={opt.key}>
          <Chip
            active={active}
            onClick={() => onChange(opt.key)}
            size="md"
            variant="default"
          >
            {active && <Check className="h-3.5 w-3.5" />}
            <span>{opt.label}</span>
            {opt.tooltip ? (
              <Info
                aria-hidden
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  active ? "text-white" : "text-gray-500",
                )}
              />
            ) : null}
          </Chip>
          {opt.tooltip ? (
            <span
              className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 min-w-[320px] max-w-[320px] -translate-x-1/2 rounded-md border border-gray-200 bg-primary px-3 py-2 text-left text-xs font-normal leading-snug text-white shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 w-[320px]"
              role="tooltip"
            >
              {opt.tooltip}
            </span>
          ) : null}
        </div>
        );
      })}
    </div>
  );
}

const CLIMATE_ICONS: Record<string, typeof Sun> = {
  any: Thermometer,
  cold: Snowflake,
  mild: Cloud,
  warm: Sun,
};

export interface JourneyFiltersFormLabels {
  accommodationTypeLabel?: string;
  arrivePrefLabel: string;
  avoidGridButton: string;
  avoidGridEmpty: string;
  avoidGridLoading: string;
  avoidHint: string;
  avoidLabel: string;
  avoidSearchModal: {
    addButton: string;
    cancelButton: string;
    saveDestinationsButton: string;
    searchPlaceholder: string;
    selectedCountTemplate: string;
    selectedDestinationsHeading: string;
    title: string;
  };
  clearButton: string;
  climateLabel: string;
  departPrefLabel: string;
  /** Localized filter option lists from dictionary; must exist. Optionally include `tooltip` for accommodation types. */
  filterOptions: {
    accommodationType: {
      label: string;
      options: Array<{ key: string; label: string; tooltip?: string }>;
    };
    arrivePref: {
      label: string;
      options: Array<{ key: string; label: string }>;
    };
    climate: { label: string; options: Array<{ key: string; label: string }> };
    departPref: {
      label: string;
      options: Array<{ key: string; label: string }>;
    };
    maxTravelTime: {
      label: string;
      options: Array<{ key: string; label: string }>;
    };
    transport: {
      label: string;
      options: Array<{ key: string; label: string }>;
    };
  };
  importantNote1: string;
  importantNote2: string;
  importantNote3: string;
  importantNote4: string;
  importantTitle: string;
  maxTravelTimeLabel: string;
  saveFiltersButton: string;
}

export interface JourneyFiltersFormProps {
  accommodationType: string | undefined;
  arrivePref: string | undefined;
  avoidDestinations: string[];
  climate: string | undefined;
  departPref: string | undefined;
  experience?: string;
  labels: JourneyFiltersFormLabels;
  maxTravelTime: string | undefined;
  onAccommodationTypeChange: (value: string) => void;
  onArrivePrefChange: (value: string) => void;
  onAvoidDestinationsChange: (cities: string[]) => void;
  /** Optional; footer is commented out — filters sync via URL (see JourneyMainContent). */
  onClear?: () => void;
  onClimateChange: (value: string) => void;
  onDepartPrefChange: (value: string) => void;
  onMaxTravelTimeChange: (value: string) => void;
  onSave?: () => void;
  originCity: string;
  originCountry: string;
}

export function JourneyFiltersForm({
  accommodationType,
  arrivePref,
  avoidDestinations,
  climate,
  departPref,
  experience,
  labels: labelsProp,
  maxTravelTime,
  onAccommodationTypeChange,
  onArrivePrefChange,
  onAvoidDestinationsChange,
  onClimateChange,
  onDepartPrefChange,
  onMaxTravelTimeChange,
  originCity,
  originCountry,
}: JourneyFiltersFormProps) {
  const accommodationTypeOptions: FilterOption[] =
    labelsProp.filterOptions.accommodationType.options.map((o) => ({
      key: o.key,
      label: o.label,
      tooltip: o.tooltip,
    }));
  const departOptions = labelsProp.filterOptions.departPref.options.map(
    (o) => ({
      key: o.key,
      label: o.label,
    }),
  );
  const arriveOptions = labelsProp.filterOptions.arrivePref.options.map(
    (o) => ({
      key: o.key,
      label: o.label,
    }),
  );
  const maxTravelTimeOptions =
    labelsProp.filterOptions.maxTravelTime.options.map((o) => ({
      key: o.key,
      label: o.label,
    }));
  const climateOptions = labelsProp.filterOptions.climate.options.map((o) => ({
    key: o.key,
    label: o.label,
  }));

  return (
    <div className="space-y-8" data-component="JourneyFiltersForm">
      <div className="rounded-lg bg-[#E8F4FC] p-4 text-sm">
        <div className="mb-2 flex items-center gap-2">
          <Sparkle
            aria-hidden
            className="h-4 w-4 shrink-0 text-[#5B7A8C] fill-[#5B7A8C]"
          />
          <span className="text-base font-bold text-ink">
            {labelsProp.importantTitle}
          </span>
        </div>
        <ul className="grid list-outside list-disc grid-cols-2 gap-x-6 gap-y-1 pl-4 text-sm font-normal text-ink">
          <li>{labelsProp.importantNote1}</li>
          <li>{labelsProp.importantNote2}</li>
          <li>{labelsProp.importantNote3}</li>
          <li>{labelsProp.importantNote4}</li>
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp.departPrefLabel}
        </h3>
        <FilterSeg
          onChange={onDepartPrefChange}
          options={departOptions}
          value={departPref}
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp.arrivePrefLabel}
        </h3>
        <FilterSeg
          onChange={onArrivePrefChange}
          options={arriveOptions}
          value={arrivePref}
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp.maxTravelTimeLabel}
        </h3>
        <FilterSeg
          onChange={onMaxTravelTimeChange}
          options={maxTravelTimeOptions}
          value={maxTravelTime}
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp.climateLabel}
        </h3>
        <div className="inline-flex flex-wrap gap-2">
          {climateOptions.map((opt) => {
            const Icon = CLIMATE_ICONS[opt.key];
            const isSelected = climate === opt.key;
            return (
              <Chip
                active={isSelected}
                key={opt.key}
                onClick={() => onClimateChange(opt.key)}
                size="md"
                variant="default"
              >
                {isSelected && <Check className="h-3.5 w-3.5" />}
                {Icon ? <Icon size={16} /> : null}
                {opt.label}
              </Chip>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp?.accommodationTypeLabel ??
            labelsProp?.filterOptions?.accommodationType?.label}
        </h3>
        <FilterSeg
          onChange={onAccommodationTypeChange}
          options={accommodationTypeOptions}
          value={accommodationType}
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          {labelsProp.avoidLabel}
        </h3>
        <p className="text-sm text-gray-500">{labelsProp.avoidHint}</p>
        <AvoidGrid
          avoidDestinations={avoidDestinations}
          experienceLevel={experience}
          labels={{
            loading: labelsProp.avoidGridLoading,
            empty: labelsProp.avoidGridEmpty,
            otherDestinationsButton: labelsProp.avoidGridButton,
            searchModal: labelsProp.avoidSearchModal,
          }}
          onAvoidDestinationsChange={onAvoidDestinationsChange}
          originCity={originCity}
          originCountry={originCountry}
          showImages={false}
        />
      </div>

      {/*
      <div className="mt-8 flex items-center justify-center gap-10 border-t border-gray-200 pt-6">
        <button
          className="text-sm font-medium text-ink underline hover:no-underline"
          onClick={onClear}
          type="button"
        >
          {labelsProp.clearButton}
        </button>
        <Button
          className="text-sm font-normal normal-case"
          onClick={onSave}
          size="md"
          type="button"
          variant="default"
        >
          {labelsProp.saveFiltersButton}
        </Button>
      </div>
      */}
    </div>
  );
}
