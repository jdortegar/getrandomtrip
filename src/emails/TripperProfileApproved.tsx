import * as React from "react";
import { getApplicationOrigin } from "@/lib/deployment";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import EmailButton from "./components/EmailButton";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailText from "./components/EmailText";

interface TripperProfileApprovedProps {
  locale: "es" | "en";
  /** Public URL; without one the button opens the editor. */
  slug: string | null;
  tripperName: string;
}

const copy = {
  es: {
    preview: "¡Tu perfil de Tripper fue aprobado!",
    eyebrow: "Tu perfil",
    heading: "¡Felicitaciones!",
    body: (name: string) =>
      `Hola ${name}, tu perfil fue aprobado. Es la versión que los viajeros ven desde ahora en Randomtrip.`,
    subtext:
      "Puedes seguir editándolo cuando quieras. Los cambios se publican después de una nueva revisión.",
    cta: "Ver mi perfil",
  },
  en: {
    preview: "Your Tripper profile was approved!",
    eyebrow: "Your profile",
    heading: "Congratulations!",
    body: (name: string) =>
      `Hi ${name}, your profile was approved. It is the version travelers see on Randomtrip from now on.`,
    subtext:
      "You can keep editing it whenever you want. Changes are published after a new review.",
    cta: "View my profile",
  },
};

export const subjects = {
  es: "Tu perfil de Tripper fue aprobado",
  en: "Your Tripper profile was approved",
};

export default function TripperProfileApproved({
  locale,
  slug,
  tripperName,
}: TripperProfileApprovedProps) {
  const c = copy[locale];
  const path = pathForLocale(
    locale,
    slug ? `/trippers/${encodeURIComponent(slug)}` : "/dashboard/tripper/profile",
  );

  return (
    <EmailLayout locale={locale} preview={c.preview}>
      <EmailHeading eyebrow={c.eyebrow}>{c.heading}</EmailHeading>
      <EmailText>{c.body(tripperName)}</EmailText>
      <EmailText variant="note">{c.subtext}</EmailText>
      <EmailButton href={`${getApplicationOrigin()}${path}`}>{c.cta}</EmailButton>
    </EmailLayout>
  );
}
