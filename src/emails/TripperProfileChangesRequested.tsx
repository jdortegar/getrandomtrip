import * as React from "react";
import { getApplicationOrigin } from "@/lib/deployment";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import EmailButton from "./components/EmailButton";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailPanel from "./components/EmailPanel";
import EmailText from "./components/EmailText";

interface TripperProfileChangesRequestedProps {
  locale: "es" | "en";
  reviewNote: string;
  tripperName: string;
}

const copy = {
  es: {
    preview: "Tu perfil de Tripper necesita algunos ajustes.",
    eyebrow: "Tu perfil",
    heading: "Tu perfil necesita ajustes",
    body: (name: string) =>
      `Hola ${name}, revisamos tu perfil y necesita algunos ajustes antes de publicarse en Randomtrip.`,
    subtext:
      "Lee la nota del revisor, haz los cambios y vuelve a enviarlo. Si ya tenías un perfil publicado, sigue visible mientras tanto.",
    reviewNoteLabel: "Nota del revisor",
    cta: "Editar mi perfil",
  },
  en: {
    preview: "Your Tripper profile needs some changes.",
    eyebrow: "Your profile",
    heading: "Your profile needs changes",
    body: (name: string) =>
      `Hi ${name}, we reviewed your profile and it needs some changes before it can be published on Randomtrip.`,
    subtext:
      "Read the reviewer note, make the changes and submit it again. If you already had a published profile, it stays visible meanwhile.",
    reviewNoteLabel: "Reviewer note",
    cta: "Edit my profile",
  },
};

export const subjects = {
  es: "Tu perfil de Tripper necesita ajustes",
  en: "Your Tripper profile needs changes",
};

export default function TripperProfileChangesRequested({
  locale,
  reviewNote,
  tripperName,
}: TripperProfileChangesRequestedProps) {
  const c = copy[locale];
  const path = pathForLocale(locale, "/dashboard/tripper/profile");

  return (
    <EmailLayout locale={locale} preview={c.preview}>
      <EmailHeading eyebrow={c.eyebrow}>{c.heading}</EmailHeading>
      <EmailText>{c.body(tripperName)}</EmailText>
      <EmailText variant="note">{c.subtext}</EmailText>
      <EmailPanel label={c.reviewNoteLabel}>{reviewNote}</EmailPanel>
      <EmailButton href={`${getApplicationOrigin()}${path}`}>{c.cta}</EmailButton>
    </EmailLayout>
  );
}
