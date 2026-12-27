export type CurrencyCode =
  | "INR"
  | "USD"
  | "EUR"
  | "GBP"
  | "AED"
  | "SGD"
  | "AUD"
  | "CAD"
  | "JPY";

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  symbol: string;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  INR: { code: "INR", name: "Indian Rupee", symbol: "₹", locale: "en-IN" },
  USD: { code: "USD", name: "US Dollar", symbol: "$", locale: "en-US" },
  EUR: { code: "EUR", name: "Euro", symbol: "€", locale: "de-DE" },
  GBP: { code: "GBP", name: "British Pound", symbol: "£", locale: "en-GB" },
  AED: { code: "AED", name: "UAE Dirham", symbol: "AED", locale: "en-AE" },
  SGD: { code: "SGD", name: "Singapore Dollar", symbol: "$", locale: "en-SG" },
  AUD: { code: "AUD", name: "Australian Dollar", symbol: "$", locale: "en-AU" },
  CAD: { code: "CAD", name: "Canadian Dollar", symbol: "$", locale: "en-CA" },
  JPY: { code: "JPY", name: "Japanese Yen", symbol: "¥", locale: "ja-JP" },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];
export const DEFAULT_CURRENCY: CurrencyCode = "INR";

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && value in CURRENCIES;
}

export function getCurrency(code: string | null | undefined): CurrencyInfo {
  return isCurrencyCode(code) ? CURRENCIES[code] : CURRENCIES[DEFAULT_CURRENCY];
}

export type ParseAmountResult =
  | { ok: true; minor: number }
  | { ok: false; error: string };

/**
 * Parse a user-entered amount into integer minor units (paise / cents).
 * Uses string arithmetic so values like 0.1 + 0.2 never touch floating point.
 */
export function parseAmount(raw: string | number): ParseAmountResult {
  let value = typeof raw === "number" ? String(raw) : raw;
  value = value
    .trim()
    .replace(/[\s,\u00a0]/g, "")
    .replace(/[₹$€£¥]/g, "")
    .replace(/^(?:rs\.?|inr|usd|eur|gbp|aed|sgd|aud|cad|jpy)/i, "");

  if (value === "") return { ok: false, error: "Enter an amount." };
  if (value.startsWith("-")) return { ok: false, error: "Amount must be greater than zero." };
  if (value.endsWith(".")) value = value.slice(0, -1);

  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return { ok: false, error: "Enter a valid amount with up to 2 decimal places." };
  }

  const [wholeRaw, fracRaw = ""] = value.split(".");
  const whole = wholeRaw.replace(/^0+(?=\d)/, "");
  if (whole.length > 12) {
    return { ok: false, error: "That amount is too large." };
  }

  const minor = Number(whole) * 100 + Number((fracRaw + "00").slice(0, 2));
  if (!Number.isSafeInteger(minor)) {
    return { ok: false, error: "That amount is too large." };
  }
  if (minor <= 0) {
    return { ok: false, error: "Amount must be greater than zero." };
  }
  return { ok: true, minor };
}

/** Like parseAmount, but blank or zero means "not set" and becomes 0. */
export function parseOptionalAmount(
  raw: string | null | undefined,
): { ok: true; minor: number } | { ok: false; error: string } {
  const value = (raw ?? "").trim();
  if (value === "" || /^0+(\.0{1,2})?$/.test(value)) return { ok: true, minor: 0 };
  return parseAmount(value);
}

/** Keeps only characters valid for an amount input while typing. */
export function sanitizeAmountInput(raw: string): string {
  let value = raw.replace(/[^\d.]/g, "");
  const firstDot = value.indexOf(".");
  if (firstDot !== -1) {
    value =
      value.slice(0, firstDot + 1) + value.slice(firstDot + 1).replace(/\./g, "");
    const [whole, frac] = value.split(".");
    value = `${whole.slice(0, 12)}.${(frac ?? "").slice(0, 2)}`;
  } else {
    value = value.slice(0, 12);
  }
  return value;
}

/** Convert integer minor units back to a plain editable string, e.g. 125050 -> "1250.50". */
export function minorToInput(minor: number): string {
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? String(whole) : `${whole}.${frac.toString().padStart(2, "0")}`;
}

export interface FormatMoneyOptions {
  /** Compact notation for chart axes, e.g. ₹1.2L */
  compact?: boolean;
  /** Always show two decimal places (even for whole amounts). */
  forceDecimals?: boolean;
  /** Prefix positive values with "+". */
  signed?: boolean;
}

export function formatMoney(
  minor: number,
  currencyCode: string | null | undefined,
  options: FormatMoneyOptions = {},
): string {
  const { locale, code } = getCurrency(currencyCode);
  const value = minor / 100;
  const abs = Math.abs(minor);

  if (options.compact) {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }

  const digits = options.forceDecimals || abs % 100 !== 0 ? 2 : 0;
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

  if (options.signed && minor > 0) return `+${formatted}`;
  return formatted;
}

/** Plain grouped number without currency symbol, e.g. 1,00,000 */
export function formatNumber(value: number, currencyCode?: string | null): string {
  const locale = getCurrency(currencyCode).locale;
  return new Intl.NumberFormat(locale).format(value);
}

export function progressPct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Largest remainder-free split of `totalMinor` across `count` tiles. */
export function splitIntoNaiveTiles(totalMinor: number, count: number): number[] {
  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}
