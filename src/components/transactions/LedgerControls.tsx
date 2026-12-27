"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, LoaderCircle, Search, X } from "lucide-react";
import { ledgerQuery, type LedgerParams } from "@/lib/params";
import type { TxType } from "@/lib/catalog";
import type { Category } from "@/lib/types";

export function LedgerControls({
  basePath,
  params,
  categories,
  fixedType,
}: {
  basePath: string;
  params: LedgerParams;
  categories: Category[];
  fixedType?: TxType;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<TxType | "">(params.type);
  const [categoryId, setCategoryId] = useState(params.categoryId);
  const [q, setQ] = useState(params.q);
  const [from, setFrom] = useState(params.from);
  const [to, setTo] = useState(params.to);
  const [sort, setSort] = useState(params.sort);

  const hasFilters = Boolean(
    params.q ||
      params.categoryId ||
      params.from ||
      params.to ||
      params.sort === "oldest" ||
      (!fixedType && params.type),
  );

  function navigate(next: {
    type: TxType | "";
    categoryId: string;
    q: string;
    from: string;
    to: string;
    sort: "newest" | "oldest";
  }) {
    const qs = ledgerQuery(next, Boolean(fixedType));
    startTransition(() => {
      router.push(`${basePath}${qs}`, { scroll: false });
    });
  }

  function current() {
    return { type, categoryId, q: q.trim(), from, to, sort };
  }

  function handleType(next: TxType | "") {
    const cat = categories.find((c) => c.id === categoryId);
    const keepCategory = cat && (!next || cat.type === next) ? categoryId : "";
    setType(next);
    setCategoryId(keepCategory);
    navigate({ ...current(), type: next, categoryId: keepCategory });
  }

  function handleCategory(nextCategoryId: string) {
    const cat = categories.find((c) => c.id === nextCategoryId);
    const nextType = fixedType ? fixedType : cat ? cat.type : type;
    setCategoryId(nextCategoryId);
    setType(nextType);
    navigate({ ...current(), categoryId: nextCategoryId, type: nextType });
  }

  function clearAll() {
    setType(fixedType ?? "");
    setCategoryId("");
    setQ("");
    setFrom("");
    setTo("");
    setSort("newest");
    startTransition(() => router.push(basePath, { scroll: false }));
  }

  const effectiveType = fixedType ?? type;
  const categoryOptions = categories.filter((c) => !effectiveType || c.type === effectiveType);
  const incomeCats = categoryOptions.filter((c) => c.type === "income");
  const expenseCats = categoryOptions.filter((c) => c.type === "expense");

  return (
    <div className="card mb-4 p-3 sm:p-4">
      <div className="flex flex-col gap-3">
        {!fixedType && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="seg" role="group" aria-label="Filter by type">
              {(
                [
                  { key: "", label: "All" },
                  { key: "income", label: "Income" },
                  { key: "expense", label: "Expenses" },
                ] as { key: TxType | ""; label: string }[]
              ).map((item) => (
                <button
                  key={item.key || "all"}
                  type="button"
                  data-active={type === item.key}
                  aria-pressed={type === item.key}
                  onClick={() => handleType(item.key)}
                  className="seg-item"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextSort = sort === "newest" ? "oldest" : "newest";
                  setSort(nextSort);
                  navigate({ ...current(), sort: nextSort });
                }}
                aria-label={sort === "newest" ? "Sorted newest first — switch to oldest first" : "Sorted oldest first — switch to newest first"}
                title={sort === "newest" ? "Showing newest first" : "Showing oldest first"}
                className="seg-item h-9 w-9 border border-line bg-surface px-0 sm:h-8 sm:w-auto sm:px-3"
              >
                {sort === "newest" ? (
                  <ArrowDownWideNarrow size={15} aria-hidden="true" />
                ) : (
                  <ArrowUpNarrowWide size={15} aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{sort === "newest" ? "Newest first" : "Oldest first"}</span>
              </button>
              {hasFilters && (
                <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm px-2">
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            navigate(current());
          }}
          className="grid grid-cols-2 gap-2 lg:grid-cols-12"
        >
          <div className="order-1 col-span-2 lg:order-1 lg:col-span-4">
            <label htmlFor="ledger-search" className="sr-only">
              Search transactions
            </label>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="ledger-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={80}
              placeholder="Search notes or categories…"
              className="input input-sm h-[38px] pl-9 pr-9"
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQ("");
                  navigate({ ...current(), q: "" });
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative order-2 col-span-1 lg:order-2 lg:col-span-3">
            <label htmlFor="ledger-category" className="sr-only">
              Category
            </label>
            <select
              id="ledger-category"
              value={categoryId}
              onChange={(e) => handleCategory(e.target.value)}
              className="select input-sm h-[38px] w-full"
            >
              <option value="">All categories</option>
              {incomeCats.length > 0 && (
                <optgroup label="Income">
                  {incomeCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {expenseCats.length > 0 && (
                <optgroup label="Expenses">
                  {expenseCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="order-3 col-span-1 lg:order-5 lg:col-span-1">
            <button
              type="submit"
              className="btn btn-primary btn-sm h-[38px] w-full px-3"
              disabled={pending}
              aria-label="Apply filters"
            >
              {pending ? (
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Search size={15} aria-hidden="true" />
              )}
              <span className="lg:hidden xl:inline">Apply</span>
            </button>
          </div>

          <div className="order-4 col-span-2 grid grid-cols-2 gap-2 lg:order-3 lg:col-span-4">
            <div>
              <label htmlFor="ledger-from" className="sr-only">
                From date
              </label>
              <input
                id="ledger-from"
                type="date"
                value={from}
                min="2000-01-01"
                max="2100-12-31"
                onChange={(e) => setFrom(e.target.value)}
                aria-label="From date"
                className="input input-sm h-[38px] w-full"
              />
            </div>
            <div>
              <label htmlFor="ledger-to" className="sr-only">
                To date
              </label>
              <input
                id="ledger-to"
                type="date"
                value={to}
                min="2000-01-01"
                max="2100-12-31"
                onChange={(e) => setTo(e.target.value)}
                aria-label="To date"
                className="input input-sm h-[38px] w-full"
              />
            </div>
          </div>
        </form>

        {fixedType && (
          <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
            <span className="text-[12px] text-muted">
              {pending ? "Updating results…" : hasFilters ? "Filters applied to this list" : "Narrow down by category, date or keyword."}
            </span>
            {hasFilters && (
              <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm">
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
