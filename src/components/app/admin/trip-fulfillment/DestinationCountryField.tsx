"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import CountrySelector from "@/components/journey/CountrySelector";
import { useFieldValidation } from "@/components/ui/FormValidationScope";
import {
  formControlClass,
  formLabelClass,
} from "@/components/ui/formControlClass";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { resolveCountryCode } from "@/lib/geo/countryNameToCode";
import { countryLabel, isIsoCountryCode } from "@/lib/geo/countryOptions";
import { cn } from "@/lib/utils";

interface DestinationCountryFieldProps {
  disabled?: boolean;
  id: string;
  label: string;
  /** Validation path inside a `FormValidationScope`. */
  name?: string;
  onChange: (code: string) => void;
  /** ISO 3166-1 alpha-2 code, or "" while no country is chosen. */
  value: string;
}

/**
 * The journey's country autocomplete for a document's destination. The parent
 * only ever sees an ISO code; text that is not a country yet stays in here.
 */
export function DestinationCountryField({
  disabled,
  id,
  label,
  name,
  onChange,
  value,
}: DestinationCountryFieldProps) {
  const params = useParams();
  const locale = (params?.locale as string)?.startsWith("en") ? "en" : "es";
  const copy = (locale === "en" ? en : es).adminTripFulfillment.addDocument;
  const [text, setText] = useState("");
  const [unresolved, setUnresolved] = useState(false);
  const validation = useFieldValidation(name, id);
  const error =
    unresolved && !value ? copy.countryUnresolved : validation.error;

  function handleChange(typed: string, code: string) {
    const picked = isIsoCountryCode(code);
    setUnresolved(false);
    setText(picked ? "" : typed);
    onChange(picked ? code : "");
  }

  /** A full name typed without picking a suggestion still counts. */
  function handleBlur() {
    if (value || !text.trim()) return;
    const code = resolveCountryCode(text);
    if (code) handleChange(text, code);
    else setUnresolved(true);
  }

  return (
    <div
      className="flex flex-col gap-2"
      data-component="DestinationCountryField"
      onBlur={handleBlur}
    >
      <label className={formLabelClass} htmlFor={id}>
        {label}
      </label>
      <CountrySelector
        aria-describedby={error ? validation.errorId : undefined}
        aria-invalid={error ? true : undefined}
        className={cn(
          formControlClass,
          "h-auto pl-11 shadow-none md:text-base",
        )}
        disabled={disabled}
        id={id}
        onChange={handleChange}
        placeholder={copy.countryPlaceholder}
        value={value ? countryLabel(value, locale) : text}
      />
      {error && (
        <p className="text-red-700 text-sm" id={validation.errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
