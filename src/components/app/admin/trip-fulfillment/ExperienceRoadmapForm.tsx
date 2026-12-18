"use client";
import { DocumentFieldGroup } from "./DocumentFieldGroup";
import { DocumentFormSubmit } from "./DocumentFormSubmit";

import { DocumentValidationForm } from "./DocumentValidationForm";
import { FormField, FormSelectField } from "@/components/ui/FormField";
import type { ExperienceRoadmapDocument } from "@/lib/types/ExperienceRoadmap";
import type {
  ExperienceRoadmapPdfCopy,
  HotelVoucherFormCopy,
  HotelVoucherPdfCopy,
} from "@/lib/types/dictionary";
import { DestinationCountryField } from "./DestinationCountryField";
import { parseExperienceRoadmap } from "@/lib/trip-documents/parsers/experienceRoadmap";
import { ExperienceRoadmapActivities } from "./ExperienceRoadmapActivities";
interface ExperienceRoadmapFormProps {
  copy: HotelVoucherFormCopy;
  onChange: (value: ExperienceRoadmapDocument) => void;
  onSubmit: (value: ExperienceRoadmapDocument) => void;
  pdfCopy: HotelVoucherPdfCopy;
  roadmapCopy: ExperienceRoadmapPdfCopy;
  submitting: boolean;
  value: ExperienceRoadmapDocument;
}
export function ExperienceRoadmapForm({
  copy,
  onChange,
  onSubmit,
  pdfCopy,
  roadmapCopy,
  submitting,
  value,
}: ExperienceRoadmapFormProps) {
  const fields = [
    ["origin", roadmapCopy.origin, "text", true],
    ["destination", roadmapCopy.destination, "text", true],
    ["startDate", roadmapCopy.startDate, "date", true],
    ["endDate", roadmapCopy.endDate, "date", true],
    ["duration", roadmapCopy.duration, "text", true],
    ["heading", roadmapCopy.heading, "text", true],
    ["mapUrl", roadmapCopy.mapUrl, "url", false],
    ["reservationReference", pdfCopy.reference, "text", false],
    ["travelerLabel", roadmapCopy.travelerLabel, "text", false],
    ["experienceLabel", roadmapCopy.experienceLabel, "text", false],
  ] as const;
  return (
    <DocumentValidationForm
      copy={copy}
      onSubmit={onSubmit}
      parse={parseExperienceRoadmap}
      submitting={submitting}
      value={value}
    >
      <fieldset className="flex flex-col gap-4" disabled={submitting}>
        <legend className="mb-4 text-sm text-neutral-700">
          {roadmapCopy.note}
        </legend>
        <DocumentFieldGroup label={copy.groups.metadata}>
          <FormField
            id="experience-label"
            name="label"
            label={copy.label}
            maxLength={120}
            onChange={(e) => onChange({ ...value, label: e.target.value })}
            required
            value={value.label}
          />
          <DestinationCountryField
            id="experience-country"
            label={pdfCopy.country}
            name="country"
            onChange={(country) => onChange({ ...value, country })}
            value={value.country}
          />
          <FormSelectField
            id="experience-locale"
            name="locale"
            label={copy.locale}
            onChange={(e) =>
              onChange({ ...value, locale: e.target.value as "en" | "es" })
            }
            value={value.locale}
          >
            <option value="en">{copy.english}</option>
            <option value="es">{copy.spanish}</option>
          </FormSelectField>
        </DocumentFieldGroup>
        <DocumentFieldGroup label={copy.groups.route}>
          {fields.map(([key, label, type, required]) => (
            <FormField
              id={`experience-${key}`}
              name={`data.${key}`}
              key={key}
              label={label}
              maxLength={4000}
              onChange={(e) =>
                onChange({
                  ...value,
                  data: { ...value.data, [key]: e.target.value },
                })
              }
              required={required}
              type={type}
              value={value.data[key] ?? ""}
            />
          ))}
        </DocumentFieldGroup>
        <DocumentFieldGroup label={copy.groups.content}>
          <ExperienceRoadmapActivities
            copy={copy}
            disabled={submitting}
            items={value.data.activities}
            onChange={(activities) =>
              onChange({ ...value, data: { ...value.data, activities } })
            }
            roadmapCopy={roadmapCopy}
            title={roadmapCopy.activities}
          />
        </DocumentFieldGroup>
        <DocumentFormSubmit label={copy.submit} />
      </fieldset>
    </DocumentValidationForm>
  );
}
