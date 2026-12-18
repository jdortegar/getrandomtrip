"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import type { SlackRecoveryCopy } from "@/lib/types/SocialImportCopy";

const JOBS = "/api/admin/social-approvals/jobs";
type RecoveryResult = "delivered" | "conflict" | "disabled" | "unconfirmed";

export function SlackDeliveryRecoveryForm({
  copy,
}: {
  copy: SlackRecoveryCopy;
}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<RecoveryResult | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (busy.current || !form.has("confirm")) return;
    busy.current = true;
    setPending(true);
    setResult(null);
    try {
      const response = await fetch(JOBS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resume_slack_delivery",
          jobId: String(form.get("jobId") ?? "").trim(),
          confirmNoExistingSlackReview: true,
        }),
      });
      setResult(
        response.ok
          ? "delivered"
          : response.status === 409
            ? "conflict"
            : response.status === 404 || response.status === 503
              ? "disabled"
              : "unconfirmed",
      );
    } catch {
      setResult("unconfirmed");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form
      aria-labelledby="slack-recovery-heading"
      className="border-t flex flex-col gap-4 max-w-2xl pt-6"
      onSubmit={handleSubmit}
    >
      <h2 className="font-semibold text-xl" id="slack-recovery-heading">
        {copy.title}
      </h2>
      <p>{copy.description}</p>
      <Link className="self-start underline" href={JOBS}>
        {copy.jobs}
      </Link>
      <FormField
        disabled={pending}
        id="slack-recovery-job"
        label={copy.jobId}
        maxLength={100}
        name="jobId"
        required
      />
      <label className="flex gap-2 items-start">
        <input
          className="mt-1"
          disabled={pending}
          name="confirm"
          required
          type="checkbox"
        />
        {copy.confirm}
      </label>
      <Button aria-busy={pending} disabled={pending} type="submit">
        {pending && <Loader2 aria-hidden className="animate-spin h-4 w-4" />}
        {pending ? copy.pending : copy.title}
      </Button>
      {result && (
        <p role={result === "delivered" ? "status" : "alert"}>{copy[result]}</p>
      )}
    </form>
  );
}
