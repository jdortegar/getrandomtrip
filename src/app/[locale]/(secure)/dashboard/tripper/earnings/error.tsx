"use client";

import Section from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { useDictionary } from "@/hooks/useDictionary";

export default function TripperEarningsError({ reset }: { error: Error; reset: () => void }) {
  const copy = useDictionary((d) => d.tripperEarnings.error);
  return (
    <Section>
      <div
        className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center shadow-sm"
        data-component="TripperEarningsError"
        role="alert"
      >
        <p className="mb-2 text-sm font-semibold text-neutral-700">{copy.title}</p>
        <p className="mb-6 text-sm text-ink">{copy.description}</p>
        <Button onClick={reset}>{copy.retry}</Button>
      </div>
    </Section>
  );
}
