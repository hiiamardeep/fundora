import type { TxType } from "./catalog";
import { isValidDateStr } from "./dates";

export type SearchParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function ledgerQuery(
  base: Pick<LedgerParams, "type" | "categoryId" | "q" | "from" | "to" | "sort">,
  fixedType = false,
): string {
  const sp = new URLSearchParams();
  if (!fixedType && base.type) sp.set("type", base.type);
  if (base.categoryId) sp.set("category", base.categoryId);
  if (base.q) sp.set("q", base.q);
  if (base.from) sp.set("from", base.from);
  if (base.to) sp.set("to", base.to);
  if (base.sort === "oldest") sp.set("sort", "oldest");
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export interface LedgerParams {
  type: TxType | "";
  categoryId: string;
  q: string;
  from: string;
  to: string;
  sort: "newest" | "oldest";
  page: number;
}

/**
 * Parse and sanitise transaction-list URL params against the user's own
 * categories so stale or foreign ids never leak into queries.
 */
export function parseLedgerParams(
  sp: SearchParams,
  categories: { id: string; type: TxType }[],
  fixedType?: TxType,
): LedgerParams {
  const rawType = firstParam(sp.type);
  let type: TxType | "" = fixedType ?? (rawType === "income" || rawType === "expense" ? rawType : "");

  const rawCategory = firstParam(sp.category);
  const cat = categories.find((c) => c.id === rawCategory);
  let categoryId = "";
  if (cat) {
    if (fixedType) {
      if (cat.type === fixedType) categoryId = cat.id;
    } else if (type) {
      if (cat.type === type) categoryId = cat.id;
    } else {
      categoryId = cat.id;
      type = cat.type;
    }
  }

  const rawFrom = firstParam(sp.from);
  const rawTo = firstParam(sp.to);
  let from = isValidDateStr(rawFrom) ? rawFrom : "";
  let to = isValidDateStr(rawTo) ? rawTo : "";
  if (from && to && from > to) [from, to] = [to, from];

  return {
    type,
    categoryId,
    q: firstParam(sp.q).trim().slice(0, 80),
    from,
    to,
    sort: firstParam(sp.sort) === "oldest" ? "oldest" : "newest",
    page: Math.max(1, Math.floor(Number(firstParam(sp.page)) || 1)),
  };
}
