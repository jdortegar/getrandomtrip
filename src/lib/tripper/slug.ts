/**
 * Cleans a public-URL field while the user types. A trailing dash is kept so
 * "juan-p" can be typed one character at a time; remove it with
 * `trimSlugInput` before validating or saving.
 */
export function normalizeSlugInput(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "");
}

export function trimSlugInput(value: string): string {
  return value.replace(/-$/, "");
}
