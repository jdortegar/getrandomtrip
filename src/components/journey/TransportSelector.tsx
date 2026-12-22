"use client";

import { Bus, Plane, Ship, Train } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TRANSPORT_IDS,
  type TransportPreferenceLabels,
} from "@/lib/helpers/transport";

export const TRANSPORT_ICONS: Record<string, typeof Plane> = {
  plane: Plane,
  ship: Ship,
  bus: Bus,
  train: Train,
};

export interface TransportSelectorLabels extends TransportPreferenceLabels {
  ariaRankedTemplate: string;
  ariaUnrankedTemplate: string;
  help: string;
  hintOrder: string;
  hintTransfers: string;
  reset: string;
  statusDone: string;
  statusNextTemplate: string;
}

export const DEFAULT_TRANSPORT_LABELS: TransportSelectorLabels = {
  anyLabel: "Cualquier transporte",
  ariaRankedTemplate: "{label}, preferencia {position}. Toca para quitar.",
  ariaUnrankedTemplate:
    "{label}, sin elegir. Toca para marcar como preferencia {position}.",
  help: "Toca las opciones en tu orden de preferencia. Si te da igual, sigue sin elegir.",
  hintOrder: "Según el destino podríamos usar otro medio de transporte.",
  hintTransfers: "Tren y Barco podrían requerir traslados extra.",
  optionLabels: { bus: "Bus", plane: "Avión", ship: "Barco", train: "Tren" },
  reset: "Empezar de nuevo",
  statusDone: "Listo, este es tu orden.",
  statusNextTemplate: "Toca tu opción {position}",
};

interface TransportSelectorProps {
  labels?: TransportSelectorLabels;
  /** Ranked ids, favorite first. Empty means no preference. */
  onChange: (orderedIds: string[]) => void;
  value: string[];
}

/** Next ranking after tapping a card: adds it last, or removes it. */
function toggleTransport(ranking: string[], id: string): string[] {
  if (ranking.includes(id)) return ranking.filter((ranked) => ranked !== id);
  const next = [...ranking, id];
  const remaining = TRANSPORT_IDS.filter((option) => !next.includes(option));
  // Only one card left: its position is already decided.
  return remaining.length === 1 ? [...next, ...remaining] : next;
}

function TransportSelector({
  labels = DEFAULT_TRANSPORT_LABELS,
  onChange,
  value,
}: TransportSelectorProps) {
  const nextPosition = String(value.length + 1);
  const status =
    value.length === 0
      ? labels.anyLabel
      : value.length === TRANSPORT_IDS.length
        ? labels.statusDone
        : labels.statusNextTemplate.replace("{position}", nextPosition);

  return (
    <div className="space-y-3" data-component="TransportSelector">
      <p className="text-base font-medium text-ink">{labels.help}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TRANSPORT_IDS.map((id) => {
          const Icon = TRANSPORT_ICONS[id];
          const label = labels.optionLabels[id] ?? id;
          const index = value.indexOf(id);
          const isRanked = index >= 0;
          const isFirst = index === 0;
          const ariaLabel = (
            isRanked ? labels.ariaRankedTemplate : labels.ariaUnrankedTemplate
          )
            .replace("{label}", label)
            .replace("{position}", isRanked ? String(index + 1) : nextPosition);
          return (
            <button
              aria-label={ariaLabel}
              className={cn(
                "relative flex min-h-28 w-full cursor-pointer touch-manipulation flex-col items-center justify-center gap-2 rounded-xl border-2 px-2 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                isFirst && "border-primary bg-primary text-white",
                isRanked && !isFirst && "border-primary bg-primary-50 text-ink",
                !isRanked && "border-gray-300 bg-white text-ink",
              )}
              data-transport-id={id}
              key={id}
              onClick={() => onChange(toggleTransport(value, id))}
              type="button"
            >
              <Icon aria-hidden size={36} />
              <span className="text-center text-base font-medium">{label}</span>
              <span
                aria-hidden
                className={cn(
                  "absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-bold",
                  isFirst && "border-white bg-white text-primary",
                  isRanked && !isFirst && "border-primary bg-primary text-white",
                  !isRanked && "border-dashed border-primary",
                )}
              >
                {isRanked ? index + 1 : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-11 items-center justify-between gap-2 text-sm">
        <span aria-live="polite">{status}</span>
        {value.length > 0 ? (
          <button
            className="min-h-11 shrink-0 cursor-pointer px-1 font-semibold text-primary underline underline-offset-4"
            onClick={() => onChange([])}
            type="button"
          >
            {labels.reset}
          </button>
        ) : null}
      </div>
      <p className="text-sm text-gray-500">
        {labels.hintOrder} {labels.hintTransfers}
      </p>
    </div>
  );
}

export default TransportSelector;
