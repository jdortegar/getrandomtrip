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

/**
 * Puts a name in copy that takes `{{name}}`. In English, a name ending in "s"
 * takes only the apostrophe: "TramandoViajes' perspective".
 */
export function nameTemplate(template: string, name: string): string {
  const fitted = /s$/i.test(name) ? template.split("{{name}}'s").join("{{name}}'") : template;
  return interpolateTemplate(fitted, { name });
}

/** Singular or plural copy for a number; both may use `{{count}}`. */
export function countTemplate(count: number, one: string, many: string): string {
  return interpolateTemplate(count === 1 ? one : many, { count: String(count) });
}
