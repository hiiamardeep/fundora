import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChartColumn,
  CircleCheck,
  Info,
  Lightbulb,
  Minus,
  PiggyBank,
  Receipt,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { buttonClass } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CashflowChart } from "@/components/dashboard/CashflowChart";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { monthLabel } from "@/lib/dates";
import { clampPct, formatMoney } from "@/lib/money";
import { firstParam, type SearchParams } from "@/lib/params";
import { getAnalytics } from "@/lib/queries";
import type { AnalyticsCategoryRow, InsightItem } from "@/lib/types";

export const metadata: Metadata = { title: "Reports" };

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function DeltaBadge({
  current,
  previous,
  invert = false,
}: {
  current: number;
  previous: number;
  invert?: boolean;
}) {
  const delta = pctChange(current, previous);
  if (delta === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
        <Minus size={11} aria-hidden="true" /> No prior month
      </span>
    );
  }
  if (delta === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
        <Minus size={11} aria-hidden="true" /> Same as last month
      </span>
    );
  }
  const up = delta > 0;
  const good = invert ? !up : up;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        good ? "bg-accent-soft text-accent-ink" : "bg-warning-soft text-warning",
      )}
    >
      {up ? <ArrowUpRight size={11} aria-hidden="true" /> : <ArrowDownRight size={11} aria-hidden="true" />}
      {Math.abs(delta)}% vs last month
    </span>
  );
}

const TONE_STYLES: Record<
  InsightItem["tone"],
  { box: string; icon: string; Icon: typeof Info; label: string }
> = {
  positive: {
    box: "border-accent/25 bg-accent-soft/70",
    icon: "bg-accent text-on-accent",
    Icon: CircleCheck,
    label: "Good news",
  },
  warning: {
    box: "border-warning/25 bg-warning-soft/70",
    icon: "bg-warning text-white",
    Icon: TriangleAlert,
    label: "Worth a look",
  },
  info: {
    box: "border-line bg-surface-2/70",
    icon: "bg-surface text-ink-2 ring-1 ring-line",
    Icon: Lightbulb,
    label: "Did you know",
  },
};

function CategoryDelta({ row, currency }: { row: AnalyticsCategoryRow; currency: string }) {
  if (row.prevMinor <= 0 && row.totalMinor > 0) {
    return (
      <span className="text-[11.5px] font-semibold text-muted">
        New this month
      </span>
    );
  }
  if (row.totalMinor === 0 && row.prevMinor > 0) {
    return (
      <span className="text-[11.5px] font-semibold text-accent-ink">
        Nothing spent this month
      </span>
    );
  }
  const diff = row.changeMinor;
  if (diff === 0) {
    return <span className="text-[11.5px] font-semibold text-muted">No change</span>;
  }
  const up = diff > 0;
  return (
    <span
      className={cn(
        "num inline-flex items-center justify-end gap-1 text-[11.5px] font-bold tabular-nums",
        up ? "text-warning" : "text-accent-ink",
      )}
    >
      {up ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
      {up ? "+" : "−"}
      {formatMoney(Math.abs(diff), currency)} vs {formatMoney(row.prevMinor, currency)}
    </span>
  );
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const months: 6 | 12 = firstParam(sp.months) === "12" ? 12 : 6;
  const currency = user.currency;
  const data = await getAnalytics(user.id, currency, months);

  const { current, previous, series, categories, insights, highestCategory, avgDailyExpenseMinor } = data;
  const prevMonthLabel = previous.month ? monthLabel(previous.month, "long") : "last month";
  const currentMonthLabel = monthLabel(current.month, "long");
  const hasAnyData = series.some((p) => p.incomeMinor > 0 || p.expenseMinor > 0);
  const hasCurrentMonth = current.txCount > 0;
  const spendCategories = categories.filter((c) => c.totalMinor > 0 || c.prevMinor > 0).slice(0, 10);
  const maxCategory = Math.max(1, ...spendCategories.map((c) => Math.max(c.totalMinor, c.prevMinor)));
  const monthsWithData = series.filter((p) => p.incomeMinor > 0 || p.expenseMinor > 0).length;

  const insightChecklist = [
    {
      done: current.expenseCount >= 3 && previous.expenseCount >= 3,
      label: `At least 3 expenses logged in both ${currentMonthLabel} and ${prevMonthLabel} for category comparisons`,
    },
    {
      done: current.incomeMinor > 0 && previous.incomeMinor > 0,
      label: `Income recorded in both months for savings-rate comparisons`,
    },
    {
      done: current.expenseCount >= 5,
      label: `5 or more expenses this month for your top-category spotlight`,
    },
  ];

  return (
    <div className="animate-rise-in">
      <PageHeader
        title="Reports"
        subtitle="Patterns, not guesses. Everything here is built from the transactions you've actually recorded."
        actions={
          <div className="seg" role="group" aria-label="Report range">
            {([6, 12] as const).map((value) => (
              <Link
                key={value}
                href={value === 6 ? "/reports" : "/reports?months=12"}
                data-active={months === value}
                aria-current={months === value ? "page" : undefined}
                className="seg-item no-underline"
              >
                {value} months
              </Link>
            ))}
          </div>
        }
      />

      {!hasAnyData ? (
        <div className="card p-4 sm:p-6">
          <EmptyState
            icon={<ChartColumn size={22} aria-hidden="true" />}
            title="Nothing to report on just yet"
            description="Reports spring to life once you've logged some income and expenses. Add a few transactions and come back — there's no sample data here, only your real numbers."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/transactions" className={buttonClass("primary", "sm")}>
                  <Receipt size={15} aria-hidden="true" /> Go to transactions
                </Link>
                <Link href="/budgets" className={buttonClass("secondary", "sm")}>
                  Set a budget
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <>
          {/* KPI grid */}
          <section aria-label={`${currentMonthLabel} summary`} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="card flex min-w-0 flex-col gap-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">Income</p>
                <span className="icon-badge h-8 w-8 bg-accent-soft text-accent-ink">
                  <ArrowDownLeft size={16} aria-hidden="true" />
                </span>
              </div>
              <p className="num truncate text-[21px] font-extrabold leading-tight text-income sm:text-[24px]">
                {formatMoney(current.incomeMinor, currency)}
              </p>
              <DeltaBadge current={current.incomeMinor} previous={previous.incomeMinor} />
            </div>

            <div className="card flex min-w-0 flex-col gap-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">Expenses</p>
                <span className="icon-badge h-8 w-8 bg-danger-soft text-danger">
                  <ArrowUpRight size={16} aria-hidden="true" />
                </span>
              </div>
              <p className="num truncate text-[21px] font-extrabold leading-tight text-expense sm:text-[24px]">
                {formatMoney(current.expenseMinor, currency)}
              </p>
              <DeltaBadge current={current.expenseMinor} previous={previous.expenseMinor} invert />
            </div>

            <div className="card flex min-w-0 flex-col gap-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">Net saved</p>
                <span className="icon-badge h-8 w-8 bg-accent-soft text-accent-ink">
                  <PiggyBank size={16} aria-hidden="true" />
                </span>
              </div>
              <p
                className={cn(
                  "num truncate text-[21px] font-extrabold leading-tight sm:text-[24px]",
                  current.netMinor < 0 ? "text-expense" : "text-ink",
                )}
              >
                {formatMoney(current.netMinor, currency)}
              </p>
              <DeltaBadge current={current.netMinor} previous={previous.netMinor} />
            </div>

            <div className="card flex min-w-0 flex-col gap-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">Savings rate</p>
                <span className="icon-badge h-8 w-8 bg-accent-soft text-accent-ink">
                  <Wallet size={16} aria-hidden="true" />
                </span>
              </div>
              <p className="num truncate text-[21px] font-extrabold leading-tight text-ink sm:text-[24px]">
                {current.savingsRate === null ? "—" : `${current.savingsRate}%`}
              </p>
              <p className="text-[11px] leading-snug text-muted">
                {current.savingsRate === null
                  ? "Needs income recorded this month"
                  : `${current.savingsRate >= 0 ? "Kept" : "Overspent"} ${Math.abs(current.savingsRate)}% of income${
                      previous.savingsRate !== null ? ` · last month ${previous.savingsRate}%` : ""
                    }`}
              </p>
            </div>
          </section>

          {/* Cashflow + daily spend */}
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
            <Panel
              className="lg:col-span-8"
              title={`Cashflow · last ${months} months`}
              subtitle={`${monthsWithData} ${monthsWithData === 1 ? "month has" : "months have"} recorded activity`}
            >
              <CashflowChart series={series} currency={currency} highlightMonth={data.endMonth} />
            </Panel>

            <div className="space-y-4 lg:col-span-4">
              <Panel title="This month at a glance" subtitle={currentMonthLabel}>
                <dl className="space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Avg. daily spend</dt>
                      <dd className="num mt-0.5 text-[19px] font-extrabold leading-none text-ink">
                        {avgDailyExpenseMinor === null ? "—" : formatMoney(avgDailyExpenseMinor, currency)}
                      </dd>
                    </div>
                    <CalendarClock size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Biggest category</dt>
                      <dd className="mt-0.5 truncate text-[14px] font-bold text-ink">
                        {highestCategory ? highestCategory.name : "No expenses yet"}
                      </dd>
                    </div>
                    {highestCategory ? (
                      <span className="icon-badge h-9 w-9 shrink-0 bg-surface text-ink-2">
                        <CategoryIcon icon={highestCategory.icon} size={17} />
                      </span>
                    ) : null}
                  </div>
                  {highestCategory && (
                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-semibold text-ink-2">
                          {formatMoney(highestCategory.totalMinor, currency)}
                        </span>
                        <span className="text-muted">{highestCategory.pct}% of this month&apos;s spending</span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar
                          value={clampPct(highestCategory.pct)}
                          height="sm"
                          label={`${highestCategory.name} share of spending`}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-[12px] text-muted">
                    <span>
                      {current.incomeCount} income · {current.expenseCount} expense{" "}
                      {current.expenseCount === 1 ? "entry" : "entries"}
                    </span>
                    <span>
                      Day {data.monthProgressDays} of {data.daysInMonth}
                    </span>
                  </div>
                </dl>
              </Panel>

              <div className="rounded-[24px] border border-line bg-surface-2/60 p-4 text-[12px] leading-relaxed text-muted">
                <p className="flex items-start gap-2">
                  <Info size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                  <span>
                    Reports only include your income and expense ledger. Savings challenges and goal
                    contributions are tracked separately and never inflate these totals.
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Insights */}
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
            <Panel
              className="lg:col-span-7"
              title="Insights"
              subtitle={`Observations from your real data for ${currentMonthLabel}`}
              action={
                <span className="icon-badge h-8 w-8 bg-surface-2 text-ink-2">
                  <Lightbulb size={15} aria-hidden="true" />
                </span>
              }
            >
              {insights.length > 0 ? (
                <ul className="space-y-2.5">
                  {insights.map((insight) => {
                    const style = TONE_STYLES[insight.tone];
                    const Icon = style.Icon;
                    return (
                      <li
                        key={insight.id}
                        className={cn("flex items-start gap-3 rounded-2xl border px-3.5 py-3", style.box)}
                      >
                        <span className={cn("icon-badge mt-0.5 h-8 w-8 shrink-0", style.icon)}>
                          <Icon size={15} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.09em] text-muted">
                            {style.label}
                          </p>
                          <p className="mt-0.5 text-[13px] font-medium leading-relaxed text-ink">
                            {insight.text}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div>
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong/70 px-4 py-6 text-center">
                    <span className="icon-badge h-11 w-11 bg-surface-2 text-muted">
                      <Lightbulb size={20} aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-[13.5px] font-bold text-ink">
                      Not enough data for insights yet
                    </p>
                    <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">
                      Rather than invent patterns, Fundora waits until there&apos;s enough of your real
                      spending to compare. Here&apos;s what will unlock insights:
                    </p>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {insightChecklist.map((item) => (
                      <li key={item.label} className="flex items-start gap-2.5 text-[12.5px] leading-snug">
                        <span
                          className={cn(
                            "mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full",
                            item.done ? "bg-accent text-on-accent" : "border border-line-strong bg-surface",
                          )}
                          aria-hidden="true"
                        >
                          {item.done && <CircleCheck size={11} />}
                        </span>
                        <span className={item.done ? "text-ink-2" : "text-muted"}>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>

            <Panel
              className="lg:col-span-5"
              title="Category pulse"
              subtitle={`${currentMonthLabel} compared with ${prevMonthLabel}`}
              action={
                <Link href="/expenses" className={buttonClass("ghost", "sm")}>
                  Expenses <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            >
              {spendCategories.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Receipt size={20} aria-hidden="true" />}
                  title="No spending to compare"
                  description="Log an expense this month or last month and category comparisons will appear here."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {spendCategories.map((row) => {
                    const curWidth = row.totalMinor > 0 ? Math.max(4, Math.round((row.totalMinor / maxCategory) * 100)) : 0;
                    const prevWidth = row.prevMinor > 0 ? Math.max(4, Math.round((row.prevMinor / maxCategory) * 100)) : 0;
                    return (
                      <li key={row.categoryId} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2.5">
                          <span className="icon-badge h-8 w-8 shrink-0 bg-surface-2 text-ink-2">
                            <CategoryIcon icon={row.icon} size={15} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="truncate text-[13px] font-semibold text-ink">{row.name}</p>
                              <p className="num shrink-0 text-[13px] font-bold text-ink">
                                {formatMoney(row.totalMinor, currency)}
                              </p>
                            </div>
                            <div className="mt-1.5 space-y-1" aria-hidden="true">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                                <div
                                  className="h-full rounded-full bg-accent transition-[width] duration-500"
                                  style={{ width: `${curWidth}%` }}
                                />
                              </div>
                              <div className="h-1 w-full overflow-hidden rounded-full bg-surface-2">
                                <div
                                  className="h-full rounded-full bg-ink/25 transition-[width] duration-500"
                                  style={{ width: `${prevWidth}%` }}
                                />
                              </div>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                              <span className="text-[11px] text-muted">
                                Last month {formatMoney(row.prevMinor, currency)}
                              </span>
                              <CategoryDelta row={row} currency={currency} />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>

          {/* Month by month table */}
          <Panel
            className="mt-4"
            title="Month by month"
            subtitle={`Income, expenses and what you kept over the last ${months} months`}
          >
            {hasCurrentMonth ? null : (
              <p className="mb-3 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
                Nothing has been recorded for {currentMonthLabel} yet. The figures for this month
                show {formatMoney(0, currency)} until you add a transaction.
              </p>
            )}
            <div className="space-y-2.5 md:hidden">
              {[...series].reverse().map((point) => {
                const rate =
                  point.incomeMinor > 0
                    ? Math.round(((point.incomeMinor - point.expenseMinor) / point.incomeMinor) * 100)
                    : null;
                const isCurrent = point.month === data.endMonth;
                return (
                  <article
                    key={point.month}
                    className={cn(
                      "rounded-2xl border border-line bg-surface-2/50 p-3.5",
                      isCurrent && "border-accent/30 bg-accent-soft/35",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[13.5px] font-bold text-ink">{monthLabel(point.month, "long")}</h3>
                        {isCurrent && (
                          <span className="badge bg-accent-soft text-accent-ink">This month</span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-2 ring-1 ring-line">
                        <span className="text-muted">Saved</span>
                        <span className="num">{rate === null ? "—" : `${rate}%`}</span>
                      </span>
                    </div>
                    <dl className="mt-3 space-y-2 border-t border-line/70 pt-3">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[11.5px] font-medium text-muted">Income</dt>
                        <dd className="num min-w-0 truncate text-right text-[12.5px] font-semibold text-income">
                          {formatMoney(point.incomeMinor, currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[11.5px] font-medium text-muted">Expenses</dt>
                        <dd className="num min-w-0 truncate text-right text-[12.5px] font-semibold text-expense">
                          {formatMoney(point.expenseMinor, currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[11.5px] font-medium text-muted">Net saved</dt>
                        <dd
                          className={cn(
                            "num min-w-0 truncate text-right text-[12.5px] font-bold",
                            point.netMinor < 0 ? "text-expense" : "text-ink",
                          )}
                        >
                          {formatMoney(point.netMinor, currency)}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
            <div className="hidden md:block">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-[10.5px] font-bold uppercase tracking-[0.09em] text-muted">
                    <th scope="col" className="pb-2.5 pr-3 font-bold">Month</th>
                    <th scope="col" className="pb-2.5 pr-3 text-right font-bold">Income</th>
                    <th scope="col" className="pb-2.5 pr-3 text-right font-bold">Expenses</th>
                    <th scope="col" className="pb-2.5 pr-3 text-right font-bold">Net saved</th>
                    <th scope="col" className="pb-2.5 text-right font-bold">Savings rate</th>
                  </tr>
                </thead>
                <tbody>
                  {[...series].reverse().map((point) => {
                    const rate =
                      point.incomeMinor > 0
                        ? Math.round(((point.incomeMinor - point.expenseMinor) / point.incomeMinor) * 100)
                        : null;
                    const isCurrent = point.month === data.endMonth;
                    return (
                      <tr
                        key={point.month}
                        className={cn(
                          "border-b border-line/70 text-[13px] last:border-0",
                          isCurrent && "bg-accent-soft/40",
                        )}
                      >
                        <th scope="row" className="py-2.5 pr-3 font-semibold text-ink">
                          {monthLabel(point.month, "long")}
                          {isCurrent && (
                            <span className="ml-1.5 rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-ink">
                              This month
                            </span>
                          )}
                        </th>
                        <td className="num py-2.5 pr-3 text-right font-semibold text-income">
                          {formatMoney(point.incomeMinor, currency)}
                        </td>
                        <td className="num py-2.5 pr-3 text-right font-semibold text-expense">
                          {formatMoney(point.expenseMinor, currency)}
                        </td>
                        <td
                          className={cn(
                            "num py-2.5 pr-3 text-right font-bold",
                            point.netMinor < 0 ? "text-expense" : "text-ink",
                          )}
                        >
                          {formatMoney(point.netMinor, currency)}
                        </td>
                        <td className="num py-2.5 text-right font-semibold text-ink-2">
                          {rate === null ? "—" : `${rate}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
