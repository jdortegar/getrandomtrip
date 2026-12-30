import { Pencil } from "lucide-react";
import { TableIconLink } from "@/components/ui/TableIconButton";
import type { Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { WaitingTripperProfile } from "@/types/tripperProfile";

interface TripperProfileQueueProps {
  copy: TripperProfileReviewDict["queue"];
  locale: Locale;
  profiles: WaitingTripperProfile[];
}

/** Profiles waiting for review, in the same table as the other admin lists. */
export function TripperProfileQueue({ copy, locale, profiles }: TripperProfileQueueProps) {
  const formatDate = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });

  return (
    <div className="space-y-10" data-component="TripperProfileQueue">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
        <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">{copy.title}</h2>
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {profiles.length === 0 ? (
          <p className="px-5 py-16 text-center text-sm text-ink">{copy.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {[copy.headers.tripper, copy.headers.submitted, copy.headers.actions].map((header) => (
                    <th
                      className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ink"
                      key={header}
                      scope="col"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {profiles.map(({ id, submittedAt, tripper }) => (
                  <tr className="transition-colors hover:bg-gray-50" key={id}>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-ink">{tripper.name}</p>
                      <p className="mt-0.5 text-xs text-ink">{tripper.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">
                      {formatDate.format(new Date(submittedAt))}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <TableIconLink
                          href={pathForLocale(locale, `/dashboard/admin/tripper-profiles/${encodeURIComponent(tripper.id)}`)}
                          title={copy.review}
                        >
                          <Pencil aria-hidden className="h-4 w-4" />
                          <span className="sr-only">{`${copy.review}: ${tripper.name}`}</span>
                        </TableIconLink>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
