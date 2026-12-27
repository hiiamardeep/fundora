export type PeriodPreset = "today" | "week" | "month" | "year" | "custom";

export const PERIOD_PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
  { key: "custom", label: "Custom" },
];

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local calendar date -> YYYY-MM-DD */
export function toDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayStr(now: Date = new Date()): string {
  return toDateStr(now);
}

/** Parse YYYY-MM-DD as a local date (no timezone drift). */
export function parseDateStr(value: string): Date | null {
  if (!DATE_RE.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function isValidDateStr(value: unknown): value is string {
  return typeof value === "string" && parseDateStr(value) !== null;
}

export function addDays(dateStr: string, days: number): string {
  const date = parseDateStr(dateStr);
  if (!date) return dateStr;
  date.setDate(date.getDate() + days);
  return toDateStr(date);
}

/** Whole days between two date strings (b - a). */
export function diffDays(a: string, b: string): number {
  const da = parseDateStr(a);
  const db = parseDateStr(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

export function daysInMonthKey(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthKeyOf(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function monthKeyFromDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function monthRange(monthKey: string): { from: string; to: string } {
  return { from: `${monthKey}-01`, to: `${monthKey}-${pad(daysInMonthKey(monthKey))}` };
}

export function addMonthsToKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return monthKeyFromDate(date);
}

/** Ascending list of the last `count` month keys ending at `endMonth`. */
export function lastNMonths(count: number, endMonth: string): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(addMonthsToKey(endMonth, -i));
  return out;
}

export function monthLabel(monthKey: string, style: "long" | "short" | "full" = "long"): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  if (style === "short") return MONTHS_SHORT[m - 1];
  if (style === "full") return `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`;
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

export function formatDate(dateStr: string, style: "short" | "medium" | "long" = "medium"): string {
  const date = parseDateStr(dateStr);
  if (!date) return dateStr;
  const d = date.getDate();
  const m = date.getMonth();
  const y = date.getFullYear();
  if (style === "short") return `${d} ${MONTHS_SHORT[m]}`;
  if (style === "long") return `${d} ${MONTHS_LONG[m]} ${y}`;
  return `${d} ${MONTHS_SHORT[m]} ${y}`;
}

/** Format a stored ISO timestamp in a stable, human friendly way. */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const hours = date.getHours();
  const minutes = pad(date.getMinutes());
  const suffix = hours >= 12 ? "pm" : "am";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${h12}:${minutes} ${suffix}`;
}

/** Resolve a preset using the given local "now". Week starts on Monday. */
export function resolvePreset(preset: Exclude<PeriodPreset, "custom">, now: Date = new Date()): { from: string; to: string } {
  const today = toDateStr(now);
  if (preset === "today") return { from: today, to: today };
  if (preset === "week") {
    const mondayOffset = (now.getDay() + 6) % 7;
    const from = addDays(today, -mondayOffset);
    return { from, to: addDays(from, 6) };
  }
  if (preset === "month") {
    return monthRange(monthKeyFromDate(now));
  }
  return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31` };
}

export function presetLabel(preset: PeriodPreset): string {
  return PERIOD_PRESETS.find((p) => p.key === preset)?.label ?? "This Month";
}

/** Human description of an explicit range, e.g. "1 – 31 Dec 2026". */
export function formatRangeLabel(from: string, to: string): string {
  if (from === to) return formatDate(from, "long");
  const a = parseDateStr(from);
  const b = parseDateStr(to);
  if (!a || !b) return `${from} – ${to}`;
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${a.getDate()} – ${b.getDate()} ${MONTHS_LONG[b.getMonth()]} ${b.getFullYear()}`;
  }
  if (a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]} ${b.getFullYear()}`;
  }
  return `${formatDate(from, "medium")} – ${formatDate(to, "medium")}`;
}
