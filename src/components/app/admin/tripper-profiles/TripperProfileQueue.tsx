import Link from "next/link";
import { Button } from "@/components/ui/Button";
import type { Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";
import type { WaitingTripperProfile } from "@/types/tripperProfile";

interface TripperProfileQueueProps {
  copy: TripperProfileReviewDict["queue"];
  locale: Locale;
  profiles: WaitingTripperProfile[];
}

export function TripperProfileQueue({ copy, locale, profiles }: TripperProfileQueueProps) {
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });

  if (profiles.length === 0) return <p className="text-base text-neutral-600">{copy.empty}</p>;
  return (
    <ul
      className="divide-y divide-neutral-200 rounded-sm border border-neutral-200 bg-white"
      data-component="TripperProfileQueue"
    >
      {profiles.map(({ id, submittedAt, tripper }) => (
        <li
          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          key={id}
        >
          <div className="min-w-0 space-y-1">
            <p className="break-words font-medium text-ink">{tripper.name}</p>
            <p className="break-all text-sm text-neutral-600">{tripper.email}</p>
            <p className="text-sm text-neutral-600">
              {copy.submittedAt.replace("{date}", formatDate.format(new Date(submittedAt)))}
            </p>
          </div>
          <Button asChild size="sm">
            <Link
              aria-label={`${copy.review}: ${tripper.name}`}
              href={pathForLocale(locale, `/dashboard/admin/tripper-profiles/${encodeURIComponent(tripper.id)}`)}
            >
              {copy.review}
            </Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}
