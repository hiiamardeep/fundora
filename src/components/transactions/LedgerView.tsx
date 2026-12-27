import Link from "next/link";
import { ChevronLeft, ChevronRight, Receipt, SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { AddTransactionButton } from "./AddTransactionButton";
import { LedgerControls } from "./LedgerControls";
import { TransactionRows } from "./TransactionRows";
import type { TxType } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { ledgerQuery, parseLedgerParams, type SearchParams } from "@/lib/params";
import { listTransactions } from "@/lib/queries";
import type { Category, User } from "@/lib/types";

const PAGE_SIZE = 12;

export async function LedgerView({
  user,
  categories,
  sp,
  basePath,
  fixedType,
}: {
  user: User;
  categories: Category[];
  sp: SearchParams;
  basePath: string;
  fixedType?: TxType;
}) {
  const params = parseLedgerParams(sp, categories, fixedType);
  const page = await listTransactions(user.id, {
    type: fixedType ?? (params.type || undefined),
    categoryId: params.categoryId || undefined,
    from: params.from || undefined,
    to: params.to || undefined,
    q: params.q || undefined,
    sort: params.sort,
    page: params.page,
    pageSize: PAGE_SIZE,
  });

  const currency = user.currency;
  const hasFilters = Boolean(
    params.q || params.categoryId || params.from || params.to || params.sort === "oldest" || (!fixedType && params.type),
  );
  const filterQuery = ledgerQuery(params, Boolean(fixedType));
  const pageHref = (n: number) => `${basePath}${filterQuery}${filterQuery ? "&" : "?"}page=${n}`;

  const title = fixedType === "income" ? "Income" : fixedType === "expense" ? "Expenses" : "Transactions";
  const subtitle =
    fixedType === "income"
      ? "Every rupee that came in — salary, freelance work, interest and more."
      : fixedType === "expense"
        ? "Everything you've spent, organised by category, date and payment method."
        : "One ledger for all your income and expenses. Search, filter and edit any entry.";

  const start = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const end = Math.min(page.total, page.page * page.pageSize);

  const netMinor = page.totals.incomeMinor - page.totals.expenseMinor;

  return (
    <div className="animate-rise-in">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <AddTransactionButton
            type={fixedType ?? "expense"}
            label={fixedType === "income" ? "Add income" : fixedType === "expense" ? "Add expense" : "Add transaction"}
          />
        }
      />

      {/* Totals for current filter */}
      {fixedType ? (
        <section aria-label="Totals" className="mb-4 grid grid-cols-3 gap-3">
          {(fixedType === "income"
            ? [
                { label: "Total income", value: formatMoney(page.totals.incomeMinor, currency), tone: "text-income" },
                { label: "Entries", value: String(page.total), tone: "text-ink" },
                {
                  label: "Average",
                  value: page.total > 0 ? formatMoney(Math.round(page.totals.incomeMinor / page.total), currency) : formatMoney(0, currency),
                  tone: "text-ink",
                },
              ]
            : [
                { label: "Total expenses", value: formatMoney(page.totals.expenseMinor, currency), tone: "text-expense" },
                { label: "Entries", value: String(page.total), tone: "text-ink" },
                {
                  label: "Average",
                  value: page.total > 0 ? formatMoney(Math.round(page.totals.expenseMinor / page.total), currency) : formatMoney(0, currency),
                  tone: "text-ink",
                },
              ]
          ).map((item) => (
            <div key={item.label} className="card min-w-0 p-3 sm:p-4">
              <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted sm:text-[11px]">
                {item.label}
              </p>
              <p className={`num mt-1.5 truncate text-[17px] font-extrabold leading-tight sm:text-[22px] ${item.tone}`}>
                {item.value}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {hasFilters ? "matching filters" : "all time"}
              </p>
            </div>
          ))}
        </section>
      ) : (
        <section aria-label="Totals" className="mb-4 grid grid-cols-3 gap-3">
          <div className="card min-w-0 p-3 sm:p-4">
            <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted sm:text-[11px]">
              Income
            </p>
            <p className="num mt-1.5 truncate text-[17px] font-extrabold leading-tight text-income sm:text-[22px]">
              {formatMoney(page.totals.incomeMinor, currency)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">{hasFilters ? "matching filters" : "all time"}</p>
          </div>
          <div className="card min-w-0 p-3 sm:p-4">
            <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted sm:text-[11px]">
              Expenses
            </p>
            <p className="num mt-1.5 truncate text-[17px] font-extrabold leading-tight text-expense sm:text-[22px]">
              {formatMoney(page.totals.expenseMinor, currency)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">{hasFilters ? "matching filters" : "all time"}</p>
          </div>
          <div className="card min-w-0 p-3 sm:p-4">
            <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted sm:text-[11px]">
              Net
            </p>
            <p
              className={`num mt-1.5 truncate text-[17px] font-extrabold leading-tight sm:text-[22px] ${
                netMinor < 0 ? "text-expense" : "text-ink"
              }`}
            >
              {formatMoney(netMinor, currency)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">income minus expenses</p>
          </div>
        </section>
      )}

      <LedgerControls
        key={ledgerQuery(params, Boolean(fixedType))}
        basePath={basePath}
        params={params}
        categories={categories}
        fixedType={fixedType}
      />

      <section className="card p-4 sm:p-5" aria-label={`${title} list`}>
        {page.items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={<SearchX size={20} aria-hidden="true" />}
              title="No transactions match your filters"
              description="Try a wider date range, a different category, or clear the search to see everything again."
              action={
                <Link href={basePath} className={buttonClass("secondary", "sm")}>
                  Clear filters
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={<Receipt size={20} aria-hidden="true" />}
              title={
                fixedType === "income"
                  ? "No income recorded yet"
                  : fixedType === "expense"
                    ? "No expenses recorded yet"
                    : "Your ledger is empty"
              }
              description={
                fixedType === "income"
                  ? "Add your salary, freelance payments or interest and watch your savings picture come together."
                  : fixedType === "expense"
                    ? "Log your first purchase or bill. Small entries add up to a clear picture."
                    : "Add your first income or expense and it will show up here right away."
              }
              action={
                <AddTransactionButton
                  type={fixedType ?? "expense"}
                  label={fixedType === "income" ? "Add income" : fixedType === "expense" ? "Add expense" : "Add transaction"}
                  size="sm"
                />
              }
            />
          )
        ) : (
          <>
            <TransactionRows items={page.items} currency={currency} />

            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
              <p className="text-[12.5px] text-muted">
                Showing <span className="font-semibold text-ink-2">{start}</span>–
                <span className="font-semibold text-ink-2">{end}</span> of{" "}
                <span className="font-semibold text-ink-2">{page.total}</span>{" "}
                {page.total === 1 ? "transaction" : "transactions"}
              </p>

              {page.totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center gap-1.5">
                  {page.page > 1 ? (
                    <Link href={pageHref(page.page - 1)} className={buttonClass("secondary", "sm")} aria-label="Previous page">
                      <ChevronLeft size={15} aria-hidden="true" /> Prev
                    </Link>
                  ) : (
                    <span className={`${buttonClass("secondary", "sm")} pointer-events-none opacity-45`} aria-disabled="true">
                      <ChevronLeft size={15} aria-hidden="true" /> Prev
                    </span>
                  )}
                  <span className="px-2 text-[12.5px] font-semibold text-ink-2">
                    Page {page.page} of {page.totalPages}
                  </span>
                  {page.page < page.totalPages ? (
                    <Link href={pageHref(page.page + 1)} className={buttonClass("secondary", "sm")} aria-label="Next page">
                      Next <ChevronRight size={15} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className={`${buttonClass("secondary", "sm")} pointer-events-none opacity-45`} aria-disabled="true">
                      Next <ChevronRight size={15} aria-hidden="true" />
                    </span>
                  )}
                </nav>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
