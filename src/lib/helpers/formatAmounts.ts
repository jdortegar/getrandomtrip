/** Display-only USD and percentage formatting; amounts arrive already calculated. */

interface UsdFormatOptions {
  /** `$` instead of the locale's disambiguated symbol (e.g. `US$` in Spanish). */
  narrowSymbol?: boolean;
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(key: string, locale: string, options: Intl.NumberFormatOptions) {
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

export function formatUsd(value: number, locale: string, { narrowSymbol = false }: UsdFormatOptions = {}): string {
  return formatterFor(`usd|${locale}|${narrowSymbol}`, locale, {
    currency: "USD",
    style: "currency",
    ...(narrowSymbol ? { currencyDisplay: "narrowSymbol" } : {}),
  }).format(value);
}

/** `0.15` -> `15%` in the locale's style, up to 2 decimals. */
export function formatPercent(rate: number, locale: string): string {
  return formatterFor(`percent|${locale}`, locale, { maximumFractionDigits: 2, style: "percent" }).format(rate);
}
