"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle, Modal } from "@/components/ui/Modal";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import { isValidEmail } from "@/lib/validation/email";

type Copy = MarketingDictionary["adminUsers"]["createTripper"];

interface CreateTripperButtonProps {
  copy: Copy;
  locale: string;
}

/** Creates the account and opens its profile, so the admin prepares it before inviting the person. */
export function CreateTripperButton({ copy, locale }: CreateTripperButtonProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<keyof Copy["errors"] | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState("");

  function handleOpenChange(next: boolean) {
    if (isSaving) return;
    setIsOpen(next);
    if (next) return;
    setEmail("");
    setError(null);
    setName("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    if (!name.trim()) return setError("invalid_name");
    if (!isValidEmail(email.trim())) return setError("invalid_email");
    setError(null);
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/users", {
        body: JSON.stringify({ email, name }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data = (await response.json()) as { error?: string; user?: { id: string } };
      if (response.ok && data.user) {
        router.push(`/${locale}/dashboard/admin/tripper-profiles/${data.user.id}`);
        return;
      }
      setError(data.error && Object.hasOwn(copy.errors, data.error) ? (data.error as keyof Copy["errors"]) : "generic");
    } catch {
      setError("generic");
    }
    setIsSaving(false);
  }

  return (
    <>
      <Button className="h-11" onClick={() => setIsOpen(true)} type="button">
        <UserPlus aria-hidden className="mr-2 h-4 w-4" />
        {copy.cta}
      </Button>
      <Modal className="max-w-md sm:max-w-md" onOpenChange={handleOpenChange} open={isOpen} showCloseButton>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl font-semibold text-ink">{copy.title}</DialogTitle>
          <DialogDescription className="text-sm text-neutral-600">{copy.description}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(event) => void handleSubmit(event)}>
          <FormField
            id="create-tripper-name"
            label={copy.nameLabel}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            size="sm"
            value={name}
          />
          <FormField
            id="create-tripper-email"
            label={copy.emailLabel}
            onChange={(event) => setEmail(event.target.value)}
            size="sm"
            type="email"
            value={email}
          />
          {error && (
            <p className="text-sm font-medium text-red-600" role="alert">
              {copy.errors[error]}
            </p>
          )}
          <DialogFooter className="sm:justify-end">
            <Button disabled={isSaving} onClick={() => handleOpenChange(false)} size="sm" type="button" variant="secondary">
              {copy.cancel}
            </Button>
            <Button disabled={isSaving} size="sm" type="submit">
              {isSaving ? copy.submitting : copy.submit}
            </Button>
          </DialogFooter>
        </form>
      </Modal>
    </>
  );
}
