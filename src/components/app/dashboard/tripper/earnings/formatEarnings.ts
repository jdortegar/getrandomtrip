/** Display only: every amount arrives already calculated by the server. */
export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
}

/** `0.15` -> `15 %` (display of a stored rate, not a calculation). */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 100)} %`;
}

export function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(
    locale.startsWith("en") ? "en-US" : "es-ES",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
      year: "numeric",
    },
  );
}
