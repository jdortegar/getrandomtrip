"use client";

import * as React from "react";
import type { ReactNode } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";

import { useFieldValidation } from "./FormValidationScope";
import { cn } from "@/lib/utils";
import {
  PeekToggleButton,
  resolvePeekDisplay,
  type FieldPeek,
} from "./field-peek";
import { FieldMeta } from "./FieldMeta";
import { formControlSizes, type FormControlSize } from "./formControlClass";

export interface FormFieldProps extends Omit<
  React.ComponentProps<"input">,
  "id" | "size"
> {
  /** Optional helper text below the field (left of the counter). */
  hint?: ReactNode;
  id: string;
  label: ReactNode;
  /** Fixed text inside the box, above what is typed (e.g. the start of a URL). */
  lead?: string;
  /** Opt-in "peek at original" toggle. Undefined by default — zero effect on other call sites. */
  peek?: FieldPeek;
  /** Shows a "length / maxLength" counter below the field. Requires `maxLength`. */
  showCount?: boolean;
  /** `sm` for dashboards; public pages keep the default. */
  size?: FormControlSize;
}

export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
  function FormField(
    {
      className,
      hint,
      id,
      label,
      lead,
      peek,
      placeholder,
      showCount = false,
      size = "default",
      type,
      value,
      ...inputProps
    },
    ref,
  ) {
    const validation = useFieldValidation(
      inputProps.name,
      id,
      inputProps["aria-describedby"],
    );
    const [isPasswordVisible, setIsPasswordVisible] = React.useState(false);
    const isPasswordField = type === "password";
    const resolvedType = isPasswordField
      ? isPasswordVisible
        ? "text"
        : "password"
      : type;

    const showPeek = !!peek && !isPasswordField;
    const { displayValue, isEmpty } = resolvePeekDisplay(peek, value);

    return (
      <div className={cn("flex flex-col", formControlSizes[size].stack)} data-component="FormField">
        <label className={formControlSizes[size].label} htmlFor={id}>
          {label}
        </label>
        <div className="relative">
          {lead ? (
            <span className="absolute left-3.5 right-3.5 top-2 truncate text-xs text-neutral-500" id={`${id}-lead`}>
              {lead}
            </span>
          ) : null}
          <input
            className={cn(
              formControlSizes[size].control,
              lead && "px-3.5 pb-2 pt-6",
              (isPasswordField || showPeek) && "pr-12",
              peek?.active && !isEmpty && "line-through",
              isEmpty && "italic",
              className,
            )}
            id={id}
            placeholder={isEmpty ? peek?.emptyLabel : placeholder}
            ref={ref}
            type={resolvedType}
            value={displayValue}
            {...inputProps}
            {...(lead ? { "aria-describedby": `${id}-lead` } : {})}
            {...(validation.error ? validation.attributes : {})}
          />
          {isPasswordField ? (
            <button
              aria-label={isPasswordVisible ? "Hide password" : "Show password"}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 transition-colors hover:text-neutral-700"
              onClick={() => setIsPasswordVisible(!isPasswordVisible)}
              type="button"
            >
              {isPasswordVisible ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          ) : null}
          {showPeek ? <PeekToggleButton peek={peek} position="input" /> : null}
        </div>
        {validation.error && (
          <p className="text-red-700 text-sm" id={validation.errorId}>
            {validation.error}
          </p>
        )}
        <FieldMeta
          count={
            showCount && inputProps.maxLength
              ? { length: String(value ?? "").length, max: inputProps.maxLength }
              : undefined
          }
          hint={hint}
        />
      </div>
    );
  },
);

FormField.displayName = "FormField";

export interface FormSelectFieldProps extends Omit<
  React.ComponentProps<"select">,
  "id" | "size"
> {
  children: ReactNode;
  id: string;
  label: ReactNode;
  /** `sm` for dashboards; public pages keep the default. */
  size?: FormControlSize;
}

export const FormSelectField = React.forwardRef<
  HTMLSelectElement,
  FormSelectFieldProps
>(function FormSelectField(
  { children, className, id, label, size = "default", ...selectProps },
  ref,
) {
  const validation = useFieldValidation(
    selectProps.name,
    id,
    selectProps["aria-describedby"],
  );
  return (
    <div className={cn("flex flex-col", formControlSizes[size].stack)} data-component="FormSelectField">
      <label className={formControlSizes[size].label} htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <select
          className={cn(
            formControlSizes[size].control,
            "appearance-none cursor-pointer pr-12",
            size === "sm" && "pr-10",
            className,
          )}
          id={id}
          ref={ref}
          {...selectProps}
          {...(validation.error ? validation.attributes : {})}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className={cn(
            "absolute -translate-y-1/2 h-5 pointer-events-none right-4 top-1/2 w-5 text-gray-500",
            size === "sm" && "h-4 right-3 w-4",
          )}
        />
      </div>
      {validation.error && (
        <p className="text-red-700 text-sm" id={validation.errorId}>
          {validation.error}
        </p>
      )}
    </div>
  );
});

FormSelectField.displayName = "FormSelectField";
