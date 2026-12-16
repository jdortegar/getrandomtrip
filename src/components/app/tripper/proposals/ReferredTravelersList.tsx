import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import type { ReferredTraveler, ReferredTravelerState } from "@/types/tripper";

type Copy = MarketingDictionary["tripperProposals"]["tripper"];

interface ReferredTravelersListProps {
  copy: Copy;
  /** Message from the last failed proposal, shown above the list. */
  actionError?: string | null;
  loadError?: boolean;
  loading: boolean;
  onPropose: (userId: string) => void;
  onRetry: () => void;
  proposingId?: string | null;
  travelers: ReferredTraveler[];
}

const STATE_TONE: Record<ReferredTravelerState, string> = {
  available: "border-neutral-300 bg-neutral-100 text-neutral-700",
  pending: "border-amber-300 bg-amber-50 text-amber-800",
  approved: "border-green-300 bg-green-50 text-green-800",
  rejected: "border-red-300 bg-red-50 text-red-800",
};

export function ReferredTravelersList({
  actionError,
  copy,
  loadError,
  loading,
  onPropose,
  onRetry,
  proposingId,
  travelers,
}: ReferredTravelersListProps) {
  return (
    <section
      className="space-y-4"
      data-component="ReferredTravelersList"
    >
      <div>
        <h2 className="font-barlow-condensed text-2xl font-bold uppercase leading-none text-ink">
          {copy.title}
        </h2>
        <p className="mt-2 text-sm text-neutral-600">{copy.description}</p>
      </div>

      {actionError && (
        <p className="text-sm text-red-600" role="alert">
          {actionError}
        </p>
      )}

      {loading ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 text-sm text-neutral-600"
          role="status"
        >
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          {copy.loading}
        </p>
      ) : loadError ? (
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm text-red-600">{copy.error}</p>
          <Button onClick={onRetry} type="button" variant="secondary">
            {copy.retry}
          </Button>
        </div>
      ) : travelers.length === 0 ? (
        <p className="text-sm text-neutral-600">{copy.empty}</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-sm border border-neutral-200 bg-white">
          {travelers.map((traveler) => {
            const canPropose =
              traveler.state === "available" || traveler.state === "rejected";
            const proposing = proposingId === traveler.id;
            return (
              <li
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                key={traveler.id}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="break-words font-medium text-ink">
                    {traveler.name?.trim() || copy.unnamed}
                  </span>
                  <span
                    className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-medium ${STATE_TONE[traveler.state]}`}
                  >
                    {copy.states[traveler.state]}
                  </span>
                </div>
                {canPropose && (
                  <Button
                    aria-busy={proposing}
                    className="w-full sm:w-auto"
                    disabled={proposing || !!proposingId}
                    onClick={() => onPropose(traveler.id)}
                    size="sm"
                    type="button"
                  >
                    {proposing ? copy.proposing : copy.propose}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
