import * as React from "react";
import { getApplicationOrigin } from "@/lib/deployment";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import EmailButton from "./components/EmailButton";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailText from "./components/EmailText";

interface TripperProfileApprovedProps {
  locale: "es" | "en";
  tripperName: string;
}

const copy = {
  es: {
    preview: "¡Tu perfil de Tripper fue aprobado!",
    eyebrow: "Tu perfil",
    heading: "¡Felicitaciones!",
    body: (name: string) =>
      `Hola ${name}, tu perfil fue aprobado. Los viajeros lo verán cuando lancemos la nueva página pública de los Trippers.`,
    subtext:
      "Puedes seguir editándolo cuando quieras. Los cambios necesitan una nueva revisión.",
    cta: "Ver mi perfil",
  },
  en: {
    preview: "Your Tripper profile was approved!",
    eyebrow: "Your profile",
    heading: "Congratulations!",
    body: (name: string) =>
      `Hi ${name}, your profile was approved. Travelers will see it when the new public page launches.`,
    subtext:
      "You can keep editing it whenever you want. Changes need a new review.",
    cta: "View my profile",
  },
};

export const subjects = {
  es: "Tu perfil de Tripper fue aprobado",
  en: "Your Tripper profile was approved",
};

export default function TripperProfileApproved({
  locale,
  tripperName,
}: TripperProfileApprovedProps) {
  const c = copy[locale];
  const path = pathForLocale(locale, "/dashboard/tripper/profile");

  return (
    <EmailLayout locale={locale} preview={c.preview}>
      <EmailHeading eyebrow={c.eyebrow}>{c.heading}</EmailHeading>
      <EmailText>{c.body(tripperName)}</EmailText>
      <EmailText variant="note">{c.subtext}</EmailText>
      <EmailButton href={`${getApplicationOrigin()}${path}`}>{c.cta}</EmailButton>
    </EmailLayout>
  );
}
