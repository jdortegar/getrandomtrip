"use client";

import type { AdminUserEditPageDict } from "@/lib/types/dictionary";
import { normalizeSlugInput } from "@/lib/tripper/slug";
import styles from "./userEdit.module.css";

interface TripperUrlFieldProps {
  copy: AdminUserEditPageDict["tripperUrl"];
  error: string | null;
  onChange: (value: string) => void;
  /** An existing URL is being changed, so links already shared will break. */
  showWarning: boolean;
  value: string;
}

export function TripperUrlField({
  copy,
  error,
  onChange,
  showWarning,
  value,
}: TripperUrlFieldProps) {
  return (
    <div className={styles.fieldGroup} data-component="TripperUrlField">
      <div>
        <label className={styles.label} htmlFor="admin-tripper-url">
          {copy.label}
        </label>
        <div className={styles.inputWrap}>
          <input
            aria-describedby="admin-tripper-url-hint"
            aria-invalid={error !== null}
            autoCapitalize="none"
            autoComplete="off"
            className={styles.numberInput}
            id="admin-tripper-url"
            onChange={(e) => onChange(normalizeSlugInput(e.target.value))}
            placeholder={copy.placeholder}
            spellCheck={false}
            type="text"
            value={value}
          />
        </div>
        <p
          className="[overflow-wrap:anywhere] mt-2 text-sm text-neutral-600"
          id="admin-tripper-url-hint"
        >
          {copy.hint}
        </p>
        {showWarning && (
          <p className="mt-2 text-sm font-medium text-amber-800" role="status">
            {copy.changeWarning}
          </p>
        )}
        {error && (
          <p className="mt-2 text-sm font-medium text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
