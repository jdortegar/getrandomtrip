"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Calendar, CreditCard, MapPin, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import {
  TableIconButton,
  TableIconLink,
} from "@/components/ui/TableIconButton";
import Img from "@/components/common/Img";
import {
  getTripExperienceDisplay,
  getTripPriceParts,
  formatTripReferenceTail,
} from "@/lib/helpers/dashboard-trip-display";
import {
  getTripTransportPreferences,
  toTransportOrderParam,
} from "@/lib/helpers/transport";
import type { Trip } from "@/lib/utils/trips";
import type { DashboardCopy } from "./types";

function usd(n: number): string {
  return `USD ${Math.round(n)}`;
}

function buildEditUrl(locale: string, trip: Trip): string {
  const params = new URLSearchParams();
  if (trip.type) params.set("travelType", trip.type);
  if (trip.level) params.set("experience", trip.level);
  if (trip.country) params.set("originCountry", trip.country);
  if (trip.city) params.set("originCity", trip.city);
  if (trip.startDate)
    params.set("startDate", trip.startDate.split("T")[0] ?? trip.startDate);
  if (trip.nights) params.set("nights", String(trip.nights));
  const transportOrder = toTransportOrderParam(getTripTransportPreferences(trip));
  if (transportOrder) params.set("transportOrder", transportOrder);
  return `/${locale}/journey?${params.toString()}`;
}

interface UnpaidTripsAlertProps {
  copy: DashboardCopy;
  locale: string;
  /** Rejects with the message `trip_paid` when the trip was paid and cannot be deleted. */
  onDelete: (tripId: string) => Promise<void>;
  trips: Trip[];
}

export function UnpaidTripsAlert({
  copy,
  locale,
  onDelete,
  trips,
}: UnpaidTripsAlertProps) {
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const deletingRef = useRef(false);

  if (trips.length === 0) return null;

  const dateLocale = locale.toLowerCase().startsWith("en") ? "en-US" : "es-ES";

  function handleOpenChange(open: boolean) {
    if (!open && !deletingRef.current) setSelectedTripId(null);
  }

  async function handleDelete() {
    const tripId = selectedTripId;
    if (
      deletingRef.current ||
      !tripId ||
      !trips.some((trip) => trip.id === tripId)
    )
      return;

    deletingRef.current = true;
    setIsDeleting(true);
    try {
      await onDelete(tripId);
      setSelectedTripId(null);
    } catch (error) {
      const isPaid = error instanceof Error && error.message === "trip_paid";
      toast.error(isPaid ? copy.unpaidTrips.deletePaid : copy.unpaidTrips.deleteFailed);
    } finally {
      deletingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <section data-component="UnpaidTripsAlert">
      {/* Section header */}
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {trips.length} pending
        </p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
          {copy.unpaidTrips.title}
        </h2>
        <p className="mt-2 text-sm text-ink">{copy.unpaidTrips.message}</p>
      </div>

      {/* Panel card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {/* Amber urgency stripe */}
        <div className="h-1 bg-amber-400" />

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink">
                  {copy.unpaidTrips.columnTrip}
                </th>
                <th className="hidden px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink sm:table-cell">
                  {copy.unpaidTrips.columnOrigin}
                </th>
                <th className="hidden px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink md:table-cell">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {copy.unpaidTrips.columnDate}
                  </span>
                </th>
                <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink">
                  {copy.unpaidTrips.columnAmount}
                </th>
                <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink">
                  {copy.unpaidTrips.columnActions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {trips.map((trip) => {
                const { total } = getTripPriceParts(trip);
                const { levelName, travelerTypeTitle, typeImageSrc } =
                  getTripExperienceDisplay(trip, locale);
                const start = trip.startDate
                  ? new Date(trip.startDate).toLocaleDateString(dateLocale, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      timeZone: "UTC",
                    })
                  : "—";
                const ref = formatTripReferenceTail(trip.id);

                return (
                  <tr
                    className="transition-colors hover:bg-gray-50"
                    key={trip.id}
                  >
                    {/* Trip */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {typeImageSrc && (
                          <div className="hidden h-12 w-12 shrink-0 overflow-hidden rounded-lg sm:block">
                            <Img
                              alt={travelerTypeTitle}
                              className="h-full w-full object-cover"
                              sizes="48px"
                              src={typeImageSrc}
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">
                            {travelerTypeTitle}
                          </p>
                          <p className="mt-0.5 text-xs text-ink">{levelName}</p>
                          <p className="mt-1 font-mono text-[10px] text-neutral-400">
                            …{ref}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Origin */}
                    <td className="hidden px-5 py-4 sm:table-cell">
                      <p className="flex items-center gap-1 text-sm text-neutral-700">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        {trip.city}, {trip.country}
                      </p>
                    </td>

                    {/* Date */}
                    <td className="hidden px-5 py-4 text-sm text-ink md:table-cell">
                      {start}
                    </td>

                    {/* Amount */}
                    <td className="px-5 py-4">
                      <p className="font-barlow-condensed text-lg font-bold leading-none text-ink">
                        {usd(total)}
                      </p>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <TableIconLink
                          href={`/${locale}/checkout?tripId=${trip.id}`}
                          title={copy.unpaidTrips.action}
                        >
                          <CreditCard className="h-4 w-4" />
                        </TableIconLink>
                        <TableIconLink
                          href={buildEditUrl(locale, trip)}
                          title={copy.unpaidTrips.editAction}
                        >
                          <Pencil className="h-4 w-4" />
                        </TableIconLink>
                        <TableIconButton
                          danger
                          disabled={isDeleting}
                          onClick={() => {
                            if (!deletingRef.current)
                              setSelectedTripId(trip.id);
                          }}
                          title={copy.unpaidTrips.deleteAction}
                        >
                          <Trash2 className="h-4 w-4" />
                        </TableIconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmModal
        cancelLabel={copy.unpaidTrips.deleteCancel}
        confirmLabel={copy.unpaidTrips.deleteAction}
        confirmingLabel={copy.unpaidTrips.deleting}
        description={copy.unpaidTrips.deleteConfirm}
        icon={Trash2}
        isConfirming={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={handleOpenChange}
        open={trips.some((trip) => trip.id === selectedTripId)}
        title={copy.unpaidTrips.deleteTitle}
        tone="danger"
      />
    </section>
  );
}
