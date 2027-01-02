/** Replace `{{key}}` placeholders in a string (dictionary-driven copy). */
export function interpolateTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.split(`{{${key}}}`).join(value);
  }
  return result;
}

/** Singular or plural copy for a number; both may use `{{count}}`. */
export function countTemplate(count: number, one: string, many: string): string {
  return interpolateTemplate(count === 1 ? one : many, { count: String(count) });
}
