"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { InviteCardShell } from "@/components/auth/InviteCardShell";
import { InviteGoogleButton } from "@/components/auth/InviteGoogleButton";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { useGoogleProvider } from "@/lib/hooks/useGoogleProvider";
import type { Locale } from "@/lib/i18n/config";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { MarketingDictionary, TripperInviteAcceptDict } from "@/lib/types/dictionary";
import { isValidPassword } from "@/lib/validation/password";

interface ActivateAccountFormProps {
  authCopy: MarketingDictionary["auth"];
  copy: TripperInviteAcceptDict;
  email: string;
  locale: Locale;
  name: string;
  token: string;
}

type Pending = "google" | "password" | null;

/** Opens an account an admin prepared: a password or Google, and straight to the profile. */
export function ActivateAccountForm({ authCopy, copy, email, locale, name, token }: ActivateAccountFormProps) {
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<Pending>(null);
  const hasGoogleProvider = useGoogleProvider();
  const text = copy.activate;

  const errorFor = (reason: unknown) => {
    if (reason === "weak_password") return authCopy.passwordPolicyHint;
    if (reason === "expired") return copy.reasonExpired;
    if (reason === "used") return copy.reasonUsed;
    return text.error;
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!isValidPassword(password)) {
      setError(authCopy.passwordPolicyHint);
      return;
    }
    setError("");
    setPending("password");
    try {
      const response = await fetch("/api/tripper-invite/accept", {
        body: JSON.stringify({ password, token }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        const { reason } = (await response.json().catch(() => ({}))) as { reason?: string };
        setError(errorFor(reason));
        setPending(null);
        return;
      }
      await signIn("credentials", { callbackUrl: pathForLocale(locale, "/dashboard/tripper/profile"), email, password });
    } catch {
      setError(text.error);
      setPending(null);
    }
  }

  /** Google proves who owns the inbox; coming back here with the link then grants the role. */
  async function handleGoogle() {
    if (pending) return;
    setError("");
    setPending("google");
    try {
      await signIn("google", { callbackUrl: `${pathForLocale(locale, "/tripper-invite")}?token=${encodeURIComponent(token)}` });
    } catch {
      setError(authCopy.loginFailed);
      setPending(null);
    }
  }

  return (
    <InviteCardShell>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{text.eyebrow}</p>
      <h1 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">{text.title}</h1>
      <p className="mt-2 text-sm text-neutral-600">{text.subtitle.replace("{name}", () => name)}</p>

      {hasGoogleProvider && (
        <InviteGoogleButton
          copy={authCopy}
          disabled={pending !== null}
          isLoading={pending === "google"}
          onClick={() => void handleGoogle()}
        />
      )}

      <form className="mt-6 space-y-6 text-left" onSubmit={(event) => void handleSubmit(event)}>
        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <FormField
          autoComplete="username"
          hint={text.emailNote}
          id="activate-email"
          label={authCopy.email}
          readOnly
          type="email"
          value={email}
        />
        <FormField
          autoComplete="new-password"
          hint={authCopy.passwordPolicyHint}
          id="activate-password"
          label={authCopy.password}
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
        <Button className="w-full whitespace-nowrap px-3 text-sm sm:text-base" disabled={pending !== null} size="lg" type="submit">
          {pending === "password" ? text.submitting : text.submit}
        </Button>
      </form>
    </InviteCardShell>
  );
}
