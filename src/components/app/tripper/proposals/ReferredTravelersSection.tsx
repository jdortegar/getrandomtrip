"use client";

import { useCallback, useEffect, useState } from "react";
import { useDictionary } from "@/hooks/useDictionary";
import type { ReferredTraveler } from "@/types/tripper";
import { ReferredTravelersList } from "./ReferredTravelersList";

export function ReferredTravelersSection() {
  const copy = useDictionary((d) => d.tripperProposals.tripper);
  const [travelers, setTravelers] = useState<ReferredTraveler[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [proposingId, setProposingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    return fetch("/api/tripper/proposals")
      .then(async (res) => {
        const data = (await res.json()) as { travelers?: ReferredTraveler[] };
        if (!res.ok || !data.travelers) throw new Error(String(res.status));
        setTravelers(data.travelers);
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

  async function propose(userId: string) {
    setProposingId(userId);
    setActionError(null);
    try {
      const res = await fetch("/api/tripper/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        const known = data.error as keyof typeof copy.refusals | undefined;
        setActionError(
          (known && copy.refusals[known]) || copy.refusals.generic,
        );
        // The state may have changed under us (already pending, no longer a Tripper...).
        if (res.status === 409) await load();
        return;
      }
      setTravelers((prev) =>
        prev.map((t) => (t.id === userId ? { ...t, state: "pending" } : t)),
      );
    } catch {
      setActionError(copy.refusals.generic);
    } finally {
      setProposingId(null);
    }
  }

  return (
    <ReferredTravelersList
      actionError={actionError}
      copy={copy}
      loadError={loadError}
      loading={loading}
      onPropose={(id) => void propose(id)}
      onRetry={retry}
      proposingId={proposingId}
      travelers={travelers}
    />
  );
}
