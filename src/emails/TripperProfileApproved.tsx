import * as React from "react";
import { getApplicationOrigin } from "@/lib/deployment";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import EmailButton from "./components/EmailButton";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailPanel from "./components/EmailPanel";
import EmailText from "./components/EmailText";

interface TripperProfileApprovedProps {
  /** An admin changed it, or published it without a submission. */
  isUpdatedByRandomtrip: boolean;
  locale: "es" | "en";
  /** Optional message from the admin. */
  note: string | null;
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
    noteLabel: "Nota del equipo",
    updated: {
      preview: "Randomtrip actualizó tu perfil de Tripper.",
      heading: "Actualizamos tu perfil",
      body: (name: string) =>
        `Hola ${name}, nuestro equipo actualizó tu perfil de Tripper y lo dejó aprobado. Los viajeros lo verán cuando lancemos la nueva página pública de los Trippers.`,
      subtext:
        "Revísalo y cambia lo que quieras. Los cambios necesitan una nueva revisión.",
    },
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
    noteLabel: "Note from the team",
    updated: {
      preview: "Randomtrip updated your Tripper profile.",
      heading: "We updated your profile",
      body: (name: string) =>
        `Hi ${name}, our team updated your Tripper profile and approved it. Travelers will see it when the new public page launches.`,
      subtext:
        "Check it and change anything you like. Changes need a new review.",
    },
  },
};

export const approvedSubjects = {
  es: "Tu perfil de Tripper fue aprobado",
  en: "Your Tripper profile was approved",
};

export const updatedSubjects = {
  es: "Actualizamos tu perfil de Tripper",
  en: "We updated your Tripper profile",
};

export default function TripperProfileApproved({
  isUpdatedByRandomtrip,
  locale,
  note,
  tripperName,
}: TripperProfileApprovedProps) {
  const c = copy[locale];
  const { body, heading, preview, subtext } = isUpdatedByRandomtrip ? c.updated : c;
  const path = pathForLocale(locale, "/dashboard/tripper/profile");

  return (
    <EmailLayout locale={locale} preview={preview}>
      <EmailHeading eyebrow={c.eyebrow}>{heading}</EmailHeading>
      <EmailText>{body(tripperName)}</EmailText>
      <EmailText variant="note">{subtext}</EmailText>
      {note ? <EmailPanel label={c.noteLabel}>{note}</EmailPanel> : null}
      <EmailButton href={`${getApplicationOrigin()}${path}`}>{c.cta}</EmailButton>
    </EmailLayout>
  );
}
