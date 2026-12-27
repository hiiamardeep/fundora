import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BudgetEditor } from "@/components/budgets/BudgetEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { requireUser } from "@/lib/auth";
import {
  MONTH_RE,
  addMonthsToKey,
  monthKeyFromDate,
  monthLabel,
  monthRange,
} from "@/lib/dates";
import { firstParam, type SearchParams } from "@/lib/params";
import {
  getBudgetView,
  getCategories,
  getCategoryBreakdown,
  getTotals,
} from "@/lib/queries";

export const metadata: Metadata = { title: "Budgets" };

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  const currentMonth = monthKeyFromDate(new Date());
  const rawMonth = firstParam(sp.month);
  const month = MONTH_RE.test(rawMonth) ? rawMonth : currentMonth;

  const prevMonth = addMonthsToKey(month, -1);
  const nextMonth = addMonthsToKey(month, 1);
  const range = monthRange(month);

  const [budget, prevBudget, allCategories, totals, breakdown] = await Promise.all([
    getBudgetView(user.id, month),
    getBudgetView(user.id, prevMonth),
    getCategories(user.id),
    getTotals(user.id, range.from, range.to),
    getCategoryBreakdown(user.id, range.from, range.to, "expense"),
  ]);
  const categories = allCategories.filter((c) => c.type === "expense");

  return (
    <div className="animate-rise-in">
      <PageHeader
        title="Budgets"
        subtitle="Plan your month before it happens. Set a spending limit, a savings target and optional caps for categories that tend to run away."
      />

      <div className="card mb-4 flex items-center justify-between gap-2 p-2.5">
        <Link
          href={`/budgets?month=${prevMonth}`}
          aria-label={`View budget for ${monthLabel(prevMonth, "long")}`}
          className={buttonClass("secondary", "icon-sm")}
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </Link>

        <div className="min-w-0 text-center">
          <p className="font-display text-[16px] font-extrabold leading-tight text-ink sm:text-[18px]">
            {monthLabel(month, "long")}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {month === currentMonth
              ? "Current month · budgets stay with the month they were made for"
              : "Viewing another month"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {month !== currentMonth && (
            <Link href="/budgets" className={buttonClass("ghost", "sm")}>
              Today
            </Link>
          )}
          <Link
            href={`/budgets?month=${nextMonth}`}
            aria-label={`View budget for ${monthLabel(nextMonth, "long")}`}
            className={buttonClass("secondary", "icon-sm")}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <BudgetEditor
        key={[
          month,
          budget.exists,
          budget.overallLimitMinor,
          budget.savingsTargetMinor,
          ...budget.categories.map((c) => `${c.categoryId}:${c.limitMinor}`),
        ].join("|")}
        month={month}
        monthLabel={monthLabel(month, "long")}
        budget={budget}
        categories={categories}
        currency={user.currency}
        monthIncomeMinor={totals.incomeMinor}
        spentByCategory={breakdown.map((b) => ({ categoryId: b.categoryId, totalMinor: b.totalMinor }))}
        canCopy={!budget.exists && prevBudget.exists}
        prevMonthLabel="last month"
        alerts={{ notify50: user.notify50, notify80: user.notify80, notify100: user.notify100 }}
      />
    </div>
  );
}
