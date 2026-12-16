"use client";

import { useCallback, useEffect, useState } from "react";
import { ProposalsList } from "@/components/app/admin/tripper-proposals/ProposalsList";
import { useDictionary } from "@/hooks/useDictionary";
import type { AdminProposalRow } from "@/types/tripper";

type Action = "approve" | "reject" | "resend";

export function AdminTripperProposalsPageClient() {
  const copy = useDictionary((d) => d.tripperProposals.admin);
  const [proposals, setProposals] = useState<AdminProposalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    return fetch("/api/admin/tripper-proposals")
      .then(async (res) => {
        const data = (await res.json()) as { proposals?: AdminProposalRow[] };
        if (!res.ok || !data.proposals) throw new Error(String(res.status));
        setProposals(data.proposals);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function retry() {
    setLoading(true);
    setLoadError(false);
    void load();
  }

  async function run(id: string, action: Action) {
    setBusyId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/tripper-proposals/${id}/${action}`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        const known = data.error as keyof typeof copy.errors | undefined;
        setActionError((known && copy.errors[known]) || copy.errors.generic);
      }
      // Success or failure, the server is the source of truth (a failed
      // approval email leaves the row in the list with a resend action).
      await load();
    } catch {
      setActionError(copy.errors.generic);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ProposalsList
      actionError={actionError}
      busyId={busyId}
      copy={copy}
      loadError={loadError}
      loading={loading}
      onApprove={(id) => void run(id, "approve")}
      onReject={(id) => void run(id, "reject")}
      onResend={(id) => void run(id, "resend")}
      onRetry={retry}
      proposals={proposals}
    />
  );
}
