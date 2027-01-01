"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { trackCustomEvent } from "@/lib/helpers/tracking/gtm";
import { CheckCircle2, Loader2, MailCheck, XCircle } from "lucide-react";
import { ActivateAccountForm } from "@/components/auth/ActivateAccountForm";
import { InviteCardShell } from "@/components/auth/InviteCardShell";
import { InviteGoogleButton } from "@/components/auth/InviteGoogleButton";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import type { Locale } from "@/lib/i18n/config";
import { isValidPassword } from "@/lib/validation/password";
import { registerErrorMessage } from "@/lib/auth/registerErrorMessages";
import { useGoogleProvider } from "@/lib/hooks/useGoogleProvider";
import type { MarketingDictionary, TripperInviteAcceptDict } from "@/lib/types/dictionary";
import type { AccessInviteKind } from "@/lib/auth/accessInviteTokens";

type Reason = "invalid" | "expired" | "used" | "missing";

export type TripperInviteResolution =
  | {
      ok: true;
      email: string;
      hasAccount: boolean;
      /** An admin prepared the account and its owner has not opened it yet. */
      isAwaitingActivation?: boolean;
      /** The visitor is already signed in to the invited account. */
      isSignedIn?: boolean;
      kind: AccessInviteKind;
      name?: string;
    }
  | { ok: false; reason: Reason };

type ExistingUserState = "granting" | "granted" | "error";
type NewUserState = "form" | "submitting" | "success" | "error";

interface TripperInviteClientProps {
  authCopy: MarketingDictionary["auth"];
  copy: TripperInviteAcceptDict;
  locale: Locale;
  resolution: TripperInviteResolution;
  token: string | null;
}

export default function TripperInviteClient({
  authCopy,
  copy,
  locale,
  resolution,
  token,
}: TripperInviteClientProps) {
  const loginHref = pathForLocale(locale, "/login");
  const reasonCopy: Record<Reason, string> = {
    invalid: copy.reasonInvalid,
    expired: copy.reasonExpired,
    used: copy.reasonUsed,
    missing: copy.reasonMissing,
  };

  if (!resolution.ok) {
    return (
      <ErrorCard copy={copy} loginHref={loginHref} reason={resolution.reason} reasonCopy={reasonCopy} data-component="TripperInviteClient" />
    );
  }

  if (resolution.isAwaitingActivation && token) {
    return (
      <ActivateAccountForm
        authCopy={authCopy}
        copy={copy}
        email={resolution.email}
        locale={locale}
        name={resolution.name ?? ""}
        token={token}
      />
    );
  }

  return resolution.hasAccount ? (
    <ExistingUserBranch
      copy={copy}
      isSignedIn={resolution.isSignedIn ?? false}
      kind={resolution.kind}
      locale={locale}
      loginHref={loginHref}
      token={token} data-component="TripperInviteClient"
    />
  ) : (
    <NewUserBranch
      authCopy={authCopy}
      copy={copy}
      email={resolution.email}
      kind={resolution.kind}
      locale={locale}
      loginHref={loginHref}
      token={token} data-component="TripperInviteClient"
    />
  );
}

function ErrorCard({
  copy,
  loginHref,
  reason,
  reasonCopy,
}: {
  copy: TripperInviteAcceptDict;
  loginHref: string;
  reason: Reason;
  reasonCopy: Record<Reason, string>;
}) {
  return (
    <InviteCardShell>
      <XCircle aria-hidden className="mx-auto mb-4 h-10 w-10 text-red-600" />
      <h1 className="font-barlow-condensed text-2xl font-bold uppercase text-ink">
        {copy.errorTitle}
      </h1>
      <p className="mt-2 text-sm text-neutral-600">{reasonCopy[reason]}</p>
      <Link className="mt-6 inline-block" href={loginHref}>
        <Button size="md" variant="secondary">
          {copy.loginCta}
        </Button>
      </Link>
    </InviteCardShell>
  );
}

function ExistingUserBranch({
  copy,
  isSignedIn,
  kind,
  locale,
  loginHref,
  token,
}: {
  copy: TripperInviteAcceptDict;
  isSignedIn: boolean;
  kind: AccessInviteKind;
  locale: Locale;
  loginHref: string;
  token: string | null;
}) {
  const c = kind === "SITE_ACCESS" ? { ...copy, ...copy.siteAccess } : copy;
  const [requestState, setState] = useState<ExistingUserState>("granting");
  const state = token ? requestState : "error";
  const [requestReason, setReason] = useState<Reason>("invalid");
  const reason = token ? requestReason : "missing";

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/tripper-invite/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();

        if (cancelled) return;

        if (res.ok && data.ok) {
          setState("granted");
        } else {
          setState("error");
          setReason((data.reason as Reason) ?? "invalid");
        }
      } catch {
        if (!cancelled) {
          setState("error");
          setReason("invalid");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state === "granting") {
    return (
      <InviteCardShell>
        <Loader2
          aria-hidden
          className="mx-auto mb-4 h-10 w-10 animate-spin text-secondary"
        />
        <h1 className="font-barlow-condensed text-2xl font-bold uppercase text-ink">
          {copy.loadingTitle}
        </h1>
        <p className="mt-2 text-sm text-neutral-600">{copy.loadingBody}</p>
      </InviteCardShell>
    );
  }

  if (state === "granted") {
    const goesToProfile = isSignedIn && kind === "TRIPPER";
    return (
      <InviteCardShell>
        <CheckCircle2
          aria-hidden
          className="mx-auto mb-4 h-10 w-10 text-green-600"
        />
        <h1 className="font-barlow-condensed text-2xl font-bold uppercase text-ink">
          {c.grantedTitle}
        </h1>
        <p className="mt-2 text-sm text-neutral-600">{goesToProfile ? copy.activate.grantedBody : c.grantedBody}</p>
        <Link className="mt-6 inline-block" href={goesToProfile ? pathForLocale(locale, "/dashboard/tripper/profile") : loginHref}>
          <Button size="md">{goesToProfile ? copy.activate.profileCta : copy.loginCta}</Button>
        </Link>
      </InviteCardShell>
    );
  }

  const reasonCopy: Record<Reason, string> = {
    invalid: copy.reasonInvalid,
    expired: copy.reasonExpired,
    used: copy.reasonUsed,
    missing: copy.reasonMissing,
  };

  return (
    <ErrorCard copy={copy} loginHref={loginHref} reason={reason} reasonCopy={reasonCopy} />
  );
}

function NewUserBranch({
  authCopy,
  copy,
  email,
  kind,
  locale,
  loginHref,
  token,
}: {
  authCopy: MarketingDictionary["auth"];
  copy: TripperInviteAcceptDict;
  email: string;
  kind: AccessInviteKind;
  locale: Locale;
  loginHref: string;
  token: string | null;
}) {
  const c = kind === "SITE_ACCESS" ? { ...copy, ...copy.siteAccess } : copy;
  const [state, setState] = useState<NewUserState>("form");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const googlePending = useRef(false);
  const hasGoogleProvider = useGoogleProvider();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (googlePending.current || state === "submitting") return;
    setError("");

    if (!name) {
      setError(authCopy.nameRequired);
      return;
    }
    if (!isValidPassword(password)) {
      setError(authCopy.passwordPolicyHint);
      return;
    }

    setState("submitting");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, inviteToken: token }),
      });
      const data = await res.json();

      if (!res.ok) {
        setState("form");
        setError(
          registerErrorMessage(data.error, authCopy) ??
            copy.registerErrorGeneric,
        );
        return;
      }

      trackCustomEvent({ event: "sign_up", method: "tripper_invite" });
      setState("success");
    } catch {
      setState("form");
      setError(copy.registerErrorGeneric);
    }
  };

  const handleGoogleSignIn = async () => {
    if (
      !token ||
      !hasGoogleProvider ||
      state === "submitting" ||
      googlePending.current
    ) {
      return;
    }
    googlePending.current = true;
    setIsGoogleLoading(true);
    setError("");
    try {
      const response = await fetch("/api/tripper-invite/oauth-init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error("Invite initialization failed");
      const result = await signIn("google", {
        callbackUrl: pathForLocale(locale, "/"),
      });
      if (result?.error) throw new Error("Google sign-in failed");
    } catch {
      setError(authCopy.loginFailed);
    } finally {
      googlePending.current = false;
      setIsGoogleLoading(false);
    }
  };

  if (state === "success") {
    return (
      <InviteCardShell>
        <MailCheck
          aria-hidden
          className="mx-auto mb-4 h-10 w-10 text-green-600"
        />
        <h1 className="font-barlow-condensed text-2xl font-bold uppercase text-ink">
          {copy.registerSuccessTitle}
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          {c.registerSuccessBody}
        </p>
        <Link className="mt-6 inline-block" href={loginHref}>
          <Button size="md">{copy.loginCta}</Button>
        </Link>
      </InviteCardShell>
    );
  }

  return (
    <InviteCardShell>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        {c.registerEyebrow}
      </p>
      <h1 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
        {c.registerTitle}
      </h1>
      <p className="mt-2 text-sm text-neutral-600">{c.registerSubtitle}</p>

      {hasGoogleProvider && (
        <InviteGoogleButton
          copy={authCopy}
          disabled={state === "submitting"}
          isLoading={isGoogleLoading}
          onClick={() => void handleGoogleSignIn()}
        />
      )}

      {error && (
        <div
          className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-left"
          role="alert"
        >
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <form className="space-y-6 text-left" onSubmit={handleSubmit}>
        <FormField
          autoComplete="name"
          id="tripper-invite-name"
          label={authCopy.nameLabel}
          onChange={(e) => setName(e.target.value)}
          placeholder={authCopy.namePlaceholder}
          required
          type="text"
          value={name}
        />
        <div>
          <FormField
            disabled
            id="tripper-invite-email"
            label={authCopy.email}
            readOnly
            type="email"
            value={email}
          />
          <p className="mt-1.5 text-xs text-ink">
            {copy.emailLockedNote}
          </p>
        </div>
        <FormField
          autoComplete="new-password"
          id="tripper-invite-password"
          label={authCopy.password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={authCopy.passwordPolicyHint}
          required
          type="password"
          value={password}
        />
        <Button
          className="w-full"
          disabled={state === "submitting" || isGoogleLoading}
          size="lg"
          type="submit"
        >
          {state === "submitting" ? copy.submitting : copy.submitLabel}
        </Button>
      </form>
    </InviteCardShell>
  );
}
