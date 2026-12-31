import { formatAdminAmount } from "@/lib/admin/format";
import type { AdminTripRequest } from "@/lib/admin/types";
import { ADDONS } from "@/lib/data/shared/addons-catalog";
import { formatTripCalendarDate } from "@/lib/helpers/formatTripCalendarDate";
import { travelerTypeOf } from "@/lib/db/tripRequestFamily";
import {
  resolveExcuseSelectionLabels,
  type LocalizedExcuseTitle,
  type LocalizedRefineOptions,
} from "@/lib/helpers/excuse-helper";
import {
  formatTripTransport,
  type TransportPreferenceLabels,
} from "@/lib/helpers/transport";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import styles from "./trip-fulfillment/fulfillment.module.css";

type DetailLabels = MarketingDictionary["adminTripEditModal"]["details"];
type LocalizedAddons = MarketingDictionary["journey"]["addons"];
type LocalizedFilters =
  MarketingDictionary["journey"]["preferencesStep"]["filterOptions"];

/** Transport has its own row: it is a ranking, not a single option. */
const FILTER_KEYS = [
  "climate",
  "accommodationType",
  "maxTravelTime",
  "departPref",
  "arrivePref",
] as const;

/** Add-on titles with quantities; an id no longer in the catalog stays visible. */
function addonTitles(addons: unknown, localized: LocalizedAddons): string {
  if (!Array.isArray(addons)) return "";
  return (addons as { id: string; qty?: number }[])
    .map(({ id, qty }) => {
      const title =
        localized?.[id]?.title ??
        ADDONS.find((addon) => addon.id === id)?.title ??
        id;
      return qty && qty > 1 ? `${title} ×${qty}` : title;
    })
    .join(", ");
}

interface DetailRowProps {
  label: string;
  value: string;
  variant?: "mono" | "price";
}

function DetailRow({ label, value, variant }: DetailRowProps) {
  const valueClass = variant
    ? `${styles.factValue} ${styles[variant]}`
    : styles.factValue;
  return (
    <div className={styles.factRow}>
      <span className={styles.factLabel}>{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}

interface TripRequestDetailsProps {
  labels: DetailLabels;
  /** Localized add-on copy (journey.addons). */
  localizedAddons?: LocalizedAddons;
  /** Localized excuse titles (journey.excuses). */
  localizedExcuses?: readonly LocalizedExcuseTitle[];
  /** Localized filter labels and options (journey.preferencesStep.filterOptions). */
  localizedFilters?: LocalizedFilters;
  /** Localized refine options (journey.refineDetailOptions). */
  localizedRefineOptions?: LocalizedRefineOptions;
  locale: string;
  ownCarLabel: string;
  /** Localized transport names (journey.detailsStep.transportSelector). */
  transportLabels: TransportPreferenceLabels;
  trip: AdminTripRequest;
}

export function TripRequestDetails({
  labels,
  localizedAddons,
  localizedExcuses,
  localizedFilters,
  localizedRefineOptions,
  locale,
  ownCarLabel,
  transportLabels,
  trip,
}: TripRequestDetailsProps) {
  const excuse = resolveExcuseSelectionLabels({
    travelerType: travelerTypeOf(trip),
    excuseKey: trip.excuseKey,
    refineDetails: trip.refineDetails,
    localizedExcuses,
    localizedRefineOptions,
  });
  return (
    <div className={styles.factList} data-component="TripRequestDetails">
      <DetailRow
        label={labels.origin}
        value={`${trip.originCity}, ${trip.originCountry}`}
      />
      <DetailRow
        label={labels.dates}
        value={`${formatTripCalendarDate(trip.startDate, locale)} — ${formatTripCalendarDate(trip.endDate, locale)}`}
        variant="mono"
      />
      <DetailRow
        label={labels.nightsPax}
        value={`${trip.nights}n · ${trip.pax} pax`}
      />
      <DetailRow
        label={labels.transport}
        value={formatTripTransport(trip, transportLabels, ownCarLabel)}
      />
      {FILTER_KEYS.map((key) => (
        <DetailRow
          key={key}
          label={localizedFilters?.[key].label ?? key}
          value={
            localizedFilters?.[key].options.find(
              (option) => option.key === trip[key],
            )?.label ?? trip[key]
          }
        />
      ))}
      <DetailRow
        label={labels.avoidDestinations}
        value={trip.avoidDestinations.join(", ") || labels.none}
      />
      <DetailRow
        label={labels.addons}
        value={addonTitles(trip.addons, localizedAddons) || labels.none}
      />
      {excuse ? (
        <DetailRow label={labels.excuse} value={excuse.title} />
      ) : null}
      {excuse && excuse.refineDetails.length > 0 ? (
        <DetailRow
          label={labels.refineDetails}
          value={excuse.refineDetails.map((detail) => detail.label).join(", ")}
        />
      ) : null}
      {trip.payment ? (
        <DetailRow
          label={labels.payment}
          value={formatAdminAmount(trip.payment.amount, trip.payment.currency)}
          variant="price"
        />
      ) : null}
    </div>
  );
}
