"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface FreeBookingConfirmFormCopy {
  paymentBack: string;
  freeNote: string;
  freeConfirm: string;
  freeProcessing: string;
}

interface FreeBookingConfirmFormProps {
  copy: FreeBookingConfirmFormCopy;
  /** Validates the contact form and saves user data first. Return false to abort. */
  onBeforeConfirm: () => Promise<boolean>;
  onCancel: () => void;
  onProcessingChange: (processing: boolean) => void;
  /** Books the trip. Resolves an error message, or null once the booking is confirmed and the page is leaving. */
  onConfirm: () => Promise<string | null>;
}

/** Stands in for the card form when the total is USD 0: nothing is charged. */
export function FreeBookingConfirmForm({
  copy,
  onBeforeConfirm,
  onCancel,
  onProcessingChange,
  onConfirm,
}: FreeBookingConfirmFormProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setIsProcessing(true);
    onProcessingChange(true);
    setErrorMessage(null);
    let leaving = false;
    try {
      if (!(await onBeforeConfirm())) return;
      const error = await onConfirm();
      if (error === null) {
        // Keep the button locked while the browser navigates to the success page.
        leaving = true;
        return;
      }
      if (mounted.current) setErrorMessage(error);
    } finally {
      inFlight.current = leaving;
      if (!leaving && mounted.current) {
        setIsProcessing(false);
        onProcessingChange(false);
      }
    }
  }

  return (
    <form className="space-y-6" data-component="FreeBookingConfirmForm" onSubmit={handleSubmit}>
      <p className="text-sm text-neutral-700" role="status">
        {copy.freeNote}
      </p>
      {errorMessage && (
        <p className="text-sm text-red-600" role="alert">
          {errorMessage}
        </p>
      )}
      <div className="flex gap-3">
        <Button disabled={isProcessing} onClick={onCancel} size="lg" type="button" variant="ghost">
          {copy.paymentBack}
        </Button>
        <Button aria-busy={isProcessing} className="flex-1" disabled={isProcessing} size="lg" type="submit">
          {isProcessing && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
          {isProcessing ? copy.freeProcessing : copy.freeConfirm}
        </Button>
      </div>
    </form>
  );
}
