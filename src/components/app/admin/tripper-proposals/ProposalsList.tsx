import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import type { AdminProposalRow } from "@/types/tripper";

type Copy = MarketingDictionary["tripperProposals"]["admin"];

interface ProposalsListProps {
  actionError?: string | null;
  copy: Copy;
  loadError?: boolean;
  loading: boolean;
  /** Id of the proposal whose action is running; every button is disabled meanwhile. */
  busyId?: string | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onResend: (id: string) => void;
  onRetry: () => void;
  proposals: AdminProposalRow[];
}

export function ProposalsList({
  actionError,
  busyId,
  copy,
  loadError,
  loading,
  onApprove,
  onReject,
  onResend,
  onRetry,
  proposals,
}: ProposalsListProps) {
  return (
    <section className="space-y-4" data-component="ProposalsList">
      <div>
        <h3 className="font-barlow-condensed text-2xl font-bold uppercase leading-none text-ink">
          {copy.title}
        </h3>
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
      ) : proposals.length === 0 ? (
        <p className="text-sm text-neutral-600">{copy.empty}</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-sm border border-neutral-200 bg-white">
          {proposals.map((proposal) => {
            const busy = busyId === proposal.id;
            const proposer = proposal.proposer
              ? proposal.proposer.name?.trim() || copy.unnamed
              : copy.unknownProposer;
            return (
              <li
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
                key={proposal.id}
              >
                <div className="min-w-0 space-y-1">
                  <p className="break-words font-medium text-ink">
                    {proposal.user.name?.trim() || copy.unnamed}
                  </p>
                  <p className="break-all text-sm text-neutral-600">
                    {proposal.user.email}
                  </p>
                  <p className="break-words text-sm text-neutral-600">
                    {copy.proposedBy.replace("{name}", proposer)}
                  </p>
                  {proposal.status === "APPROVED" && (
                    <p className="text-sm font-medium text-amber-800">
                      {copy.inviteFailed}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {proposal.status === "PENDING" ? (
                    <>
                      <Button
                        aria-busy={busy}
                        className="w-full sm:w-auto"
                        disabled={!!busyId}
                        onClick={() => onApprove(proposal.id)}
                        size="sm"
                        type="button"
                      >
                        {busy ? copy.working : copy.approve}
                      </Button>
                      <Button
                        className="w-full sm:w-auto"
                        disabled={!!busyId}
                        onClick={() => onReject(proposal.id)}
                        size="sm"
                        type="button"
                        variant="secondary"
                      >
                        {copy.reject}
                      </Button>
                    </>
                  ) : (
                    <Button
                      aria-busy={busy}
                      className="w-full sm:w-auto"
                      disabled={!!busyId}
                      onClick={() => onResend(proposal.id)}
                      size="sm"
                      type="button"
                    >
                      {busy ? copy.working : copy.resend}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
