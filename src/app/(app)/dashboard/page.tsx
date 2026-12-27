import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Flag,
  PiggyBank,
  Receipt,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PeriodSelector } from "@/components/dashboard/PeriodSelector";
import { BudgetAlertBanner } from "@/components/dashboard/BudgetAlertBanner";
import { CashflowChart } from "@/components/dashboard/CashflowChart";
import { TransactionRows } from "@/components/transactions/TransactionRows";
import { AddTransactionButton } from "@/components/transactions/AddTransactionButton";
import { requireUser } from "@/lib/auth";
import { budgetTone, savingsRate } from "@/lib/analytics";
import { getChallengeTheme } from "@/lib/challenges";
import {
  formatRangeLabel,
  isValidDateStr,
  monthLabel,
  presetLabel,
  resolvePreset,
  type PeriodPreset,
} from "@/lib/dates";
import { clampPct, formatMoney } from "@/lib/money";
import { firstParam } from "@/lib/params";
import { getDashboardData } from "@/lib/queries";

export const metadata: Metadata = { title: "Dashboard" };

const PRESETS: PeriodPreset[] = ["today", "week", "month", "year", "custom"];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  let preset: PeriodPreset = PRESETS.includes(firstParam(sp.preset) as PeriodPreset)
    ? (firstParam(sp.preset) as PeriodPreset)
    : "month";
  let from = isValidDateStr(firstParam(sp.from)) ? firstParam(sp.from) : "";
  let to = isValidDateStr(firstParam(sp.to)) ? firstParam(sp.to) : "";

  if (preset === "custom") {
    if (!from || !to) {
      preset = "month";
      const range = resolvePreset("month");
      from = range.from;
      to = range.to;
    }
  } else if (!from || !to) {
    const range = resolvePreset(preset);
    from = range.from;
    to = range.to;
  }
  if (from > to) [from, to] = [to, from];

  const data = await getDashboardData(user, from, to);
  const { summary, balance, budget, alert, savings, breakdown, recent, challenges, series } = data;
  const currency = user.currency;

  const firstName = user.name.trim().split(/\s+/)[0] || "there";
  const rangeLabel = formatRangeLabel(from, to);
  const periodName = preset === "custom" ? rangeLabel : presetLabel(preset);
  const netRate = savingsRate(summary.incomeMinor, summary.expenseMinor);

  const budgetPct = budget.pct;
  const budgetToneValue = budgetTone(budgetPct);
  const budgetToneKey = budgetToneValue === "ok" ? "accent" : budgetToneValue === "warn" ? "warning" : "danger";

  const savingsPctRaw = savings.pct;
  const savingsBar = clampPct(savingsPctRaw ?? 0);
  const savingsReached = savings.targetMinor > 0 && (savingsPctRaw ?? 0) >= 100;

  return (
    <div className="animate-rise-in">
      <PageHeader
        eyebrow={`${monthLabel(data.currentMonth, "long")} · ${rangeLabel}`}
        title={`Welcome back, ${firstName}`}
        subtitle={`Here's how your money is doing for ${periodName.toLowerCase()}.`}
        actions={
          <PeriodSelector
            key={`${preset}-${from}-${to}`}
            preset={preset}
            from={from}
            to={to}
          />
        }
      />

      {alert && <BudgetAlertBanner alert={alert} month={data.currentMonth} currency={currency} />}

      {/* Summary cards */}
      <section aria-label="Financial summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="balance-card relative col-span-2 flex flex-col justify-between overflow-hidden rounded-[24px] p-4 sm:p-5 lg:col-span-1">
          <div
            className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-[#4ade9a]/25 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/70 sm:text-xs">
              Available Balance
            </p>
            <span className="icon-badge h-8 w-8 bg-white/10 text-[#b7f3d8]">
              <Wallet size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="relative mt-4">
            <p className="num text-[27px] font-extrabold leading-tight text-white sm:text-[29px]">
              {formatMoney(balance.netMinor, currency)}
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-white/65">
              All-time income minus expenses
            </p>
          </div>
          <div className="relative mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] font-medium text-white/75">
            <span className="inline-flex items-center gap-1">
              <ArrowDownLeft size={12} className="text-[#86efac]" aria-hidden="true" />
              In {formatMoney(balance.incomeMinor, currency, { compact: true })}
            </span>
            <span className="inline-flex items-center gap-1">
              <ArrowUpRight size={12} className="text-[#fda4af]" aria-hidden="true" />
              Out {formatMoney(balance.expenseMinor, currency, { compact: true })}
            </span>
          </div>
        </div>

        <div className="card flex min-w-0 flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.09em] text-muted sm:text-xs">
              Income
            </p>
            <span className="icon-badge h-8 w-8 shrink-0 bg-accent-soft text-accent-ink">
              <ArrowDownLeft size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="num truncate text-[21px] font-extrabold leading-tight text-income sm:text-[24px]">
              {formatMoney(summary.incomeMinor, currency)}
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-muted sm:text-xs">
              {summary.incomeCount === 0
                ? "No income logged in this period"
                : `${summary.incomeCount} ${summary.incomeCount === 1 ? "entry" : "entries"} · ${periodName}`}
            </p>
          </div>
        </div>

        <div className="card flex min-w-0 flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.09em] text-muted sm:text-xs">
              Expenses
            </p>
            <span className="icon-badge h-8 w-8 shrink-0 bg-danger-soft text-danger">
              <ArrowUpRight size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="num truncate text-[21px] font-extrabold leading-tight text-expense sm:text-[24px]">
              {formatMoney(summary.expenseMinor, currency)}
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-muted sm:text-xs">
              {summary.expenseCount === 0
                ? "No expenses logged in this period"
                : `${summary.expenseCount} ${summary.expenseCount === 1 ? "entry" : "entries"} · ${periodName}`}
            </p>
          </div>
        </div>

        <div className="card col-span-2 flex min-w-0 flex-col gap-3 p-4 sm:p-5 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.09em] text-muted sm:text-xs">
              Net Savings
            </p>
            <span className="icon-badge h-8 w-8 shrink-0 bg-accent-soft text-accent-ink">
              <PiggyBank size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="min-w-0">
            <p
              className={
                summary.netMinor < 0
                  ? "num truncate text-[21px] font-extrabold leading-tight text-expense sm:text-[24px]"
                  : "num truncate text-[21px] font-extrabold leading-tight text-ink sm:text-[24px]"
              }
            >
              {formatMoney(summary.netMinor, currency)}
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-muted sm:text-xs">
              {summary.txCount === 0
                ? "Nothing logged in this period yet"
                : netRate === null
                  ? "Income minus expenses this period"
                  : summary.netMinor < 0
                    ? "Expenses are higher than income this period"
                    : `${netRate}% of income kept · income minus expenses`}
            </p>
          </div>
        </div>
      </section>

      {/* Cashflow + budget */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-8"
          title="Cashflow"
          subtitle="Income vs expenses over the last 6 months"
          action={
            <Link href="/reports" className={buttonClass("ghost", "sm")}>
              Reports <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          <CashflowChart series={series} currency={currency} highlightMonth={data.currentMonth} />
        </Panel>

        <Panel
          className="lg:col-span-4"
          title="Monthly budget"
          subtitle={monthLabel(data.currentMonth, "long")}
          action={
            <Link href="/budgets" className={buttonClass("ghost", "sm")}>
              {budget.exists && budget.overallLimitMinor > 0 ? "Edit" : "Set up"}
            </Link>
          }
        >
          {!budget.exists || budget.overallLimitMinor <= 0 ? (
            <div className="flex h-full flex-col">
              <EmptyState
                compact
                icon={<Wallet size={20} aria-hidden="true" />}
                title="No budget for this month yet"
                description="Set a monthly spending limit and Fundora will track it with gentle alerts as you go."
                action={
                  <Link href="/budgets" className={buttonClass("primary", "sm")}>
                    Create a budget
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Spent</p>
                  <p className="num mt-0.5 text-[26px] font-extrabold leading-none text-ink">
                    {formatMoney(budget.spentMinor, currency)}
                  </p>
                </div>
                <span
                  className={
                    budgetToneKey === "danger"
                      ? "badge bg-danger-soft text-danger"
                      : budgetToneKey === "warning"
                        ? "badge bg-warning-soft text-warning"
                        : "badge bg-accent-soft text-accent-ink"
                  }
                >
                  {budgetPct}% used
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                of {formatMoney(budget.overallLimitMinor, currency)} monthly limit
              </p>

              <div className="mt-4">
                <ProgressBar
                  value={clampPct(budgetPct)}
                  tone={budgetToneKey}
                  height="lg"
                  label="Monthly budget used"
                />
              </div>

              <div
                className={
                  budget.remainingMinor < 0
                    ? "mt-3 rounded-2xl bg-danger-soft px-3.5 py-3 text-danger"
                    : "mt-3 rounded-2xl bg-accent-soft px-3.5 py-3 text-accent-ink"
                }
              >
                <p className="num text-[17px] font-extrabold leading-tight">
                  {budget.remainingMinor < 0
                    ? `${formatMoney(Math.abs(budget.remainingMinor), currency)} over budget`
                    : `${formatMoney(budget.remainingMinor, currency)} left`}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug opacity-85">
                  {budget.remainingMinor < 0
                    ? "Consider pausing non-essential spending for the rest of the month."
                    : "That's what's left for the rest of the month."}
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Receipt size={14} aria-hidden="true" />
                  {budget.categories.length > 0
                    ? `${budget.categories.length} category limits`
                    : "No category limits set"}
                </span>
                <Link href="/budgets" className="link">
                  Details
                </Link>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* Recent + savings */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-8"
          title="Recent transactions"
          subtitle="Your latest activity across income and expenses"
          action={
            <Link href="/transactions" className={buttonClass("ghost", "sm")}>
              View all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState
              icon={<Receipt size={20} aria-hidden="true" />}
              title="No transactions yet"
              description="Log your first income or expense and your dashboard will start filling up."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <AddTransactionButton type="expense" label="Add expense" size="sm" />
                  <AddTransactionButton type="income" label="Add income" variant="secondary" size="sm" />
                </div>
              }
            />
          ) : (
            <TransactionRows items={recent} currency={currency} dense />
          )}
        </Panel>

        <Panel
          className="lg:col-span-4"
          title="This month's savings"
          subtitle="Net saved towards your monthly target"
          action={
            <Link href="/budgets" className={buttonClass("ghost", "sm")}>
              Edit target
            </Link>
          }
        >
          {savings.targetMinor <= 0 ? (
            <EmptyState
              compact
              icon={<Target size={20} aria-hidden="true" />}
              title="No savings target yet"
              description="Pick a monthly savings target in your budget and watch your progress build up."
              action={
                <Link href="/budgets" className={buttonClass("primary", "sm")}>
                  Set a target
                </Link>
              }
            />
          ) : (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Saved so far</p>
                  <p
                    className={
                      savings.netMinor < 0
                        ? "num mt-0.5 text-[26px] font-extrabold leading-none text-expense"
                        : "num mt-0.5 text-[26px] font-extrabold leading-none text-ink"
                    }
                  >
                    {formatMoney(savings.netMinor, currency)}
                  </p>
                  <p className="mt-1.5 text-xs text-muted">
                    of {formatMoney(savings.targetMinor, currency)} target
                  </p>
                </div>
                <span
                  className={
                    savingsReached
                      ? "badge bg-accent text-on-accent"
                      : "badge bg-accent-soft text-accent-ink"
                  }
                >
                  {savingsReached && <CircleCheck size={12} aria-hidden="true" />}
                  {savingsPctRaw === null ? "—" : `${Math.round(savingsPctRaw)}%`}
                </span>
              </div>

              <div className="mt-4">
                <ProgressBar
                  value={savingsBar}
                  tone="accent"
                  height="lg"
                  label="Monthly savings progress"
                />
              </div>

              <p className="mt-3 rounded-2xl bg-surface-2 px-3.5 py-3 text-[12px] leading-relaxed text-ink-2">
                {savingsReached ? (
                  <span className="inline-flex items-start gap-1.5 font-semibold text-accent-ink">
                    <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    Target reached! Anything extra is a head start on next month.
                  </span>
                ) : savings.netMinor < 0 ? (
                  "Your expenses are higher than your income this month. A small trim can turn this around."
                ) : (
                  <>
                    Income {formatMoney(savings.incomeMinor, currency)} minus expenses{" "}
                    {formatMoney(savings.expenseMinor, currency)} = what you kept this month.
                  </>
                )}
              </p>
              <p className="mt-auto pt-3 text-[11.5px] leading-relaxed text-muted">
                Savings challenges and goals are tracked separately and never count as expenses.
              </p>
            </div>
          )}
        </Panel>
      </div>

      {/* Breakdown + challenges */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-5"
          title="Where your money went"
          subtitle={preset === "custom" ? rangeLabel : `Top expense categories · ${periodName}`}
          action={
            <Link href="/expenses" className={buttonClass("ghost", "sm")}>
              Expenses <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          {breakdown.length === 0 ? (
            <EmptyState
              compact
              icon={<ArrowUpRight size={20} aria-hidden="true" />}
              title="No expenses in this period"
              description="Choose another period above, or log an expense to see where your money goes."
            />
          ) : (
            <ul className="space-y-3.5">
              {breakdown.slice(0, 5).map((item) => (
                <li key={item.categoryId}>
                  <div className="flex items-center gap-2.5">
                    <span className="icon-badge h-8 w-8 bg-surface-2 text-ink-2">
                      <CategoryIcon icon={item.icon} size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-ink">{item.name}</p>
                        <p className="num shrink-0 text-[13px] font-bold text-ink">
                          {formatMoney(item.totalMinor, currency)}
                        </p>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <ProgressBar value={item.pct} height="xs" className="flex-1" />
                        <span className="w-9 shrink-0 text-right text-[11px] font-semibold text-muted">
                          {item.pct}%
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          className="lg:col-span-7"
          title="Active savings challenges"
          subtitle={
            challenges.length === 0
              ? "Turn saving into a game of small wins"
              : `${data.openChallengeCount} open challenge${data.openChallengeCount === 1 ? "" : "s"} in progress`
          }
          action={
            <Link href="/savings" className={buttonClass("ghost", "sm")}>
              All challenges <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          {challenges.length === 0 ? (
            <EmptyState
              compact
              icon={<Flag size={20} aria-hidden="true" />}
              title="No challenges in progress"
              description="Pick a ₹5,000 or ₹20,000 template, tap tiles as you save, and watch them fill up."
              action={
                <Link href="/savings" className={buttonClass("primary", "sm")}>
                  Start a challenge
                </Link>
              }
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-3">
              {challenges.map((challenge) => {
                const theme = getChallengeTheme(challenge.theme);
                return (
                  <li key={challenge.id} className="min-w-0">
                    <Link
                      href={`/savings/${challenge.id}`}
                      className="card-hover group flex h-full flex-col rounded-2xl border border-line bg-surface-2/60 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1" aria-hidden="true">
                          {theme.swatch.map((color, i) => (
                            <span
                              key={i}
                              className="h-3 w-3 rounded-full border border-black/10"
                              style={{ background: color }}
                            />
                          ))}
                        </span>
                        <span
                          className={
                            challenge.status === "paused"
                              ? "badge bg-warning-soft text-warning"
                              : "badge bg-accent-soft text-accent-ink"
                          }
                        >
                          {challenge.status === "paused" ? "Paused" : "Active"}
                        </span>
                      </div>
                      <p className="mt-2.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-ink">
                        {challenge.name}
                      </p>
                      <div className="mt-2.5 flex items-baseline justify-between gap-2">
                        <p className="num text-[15px] font-extrabold text-ink">
                          {formatMoney(challenge.savedMinor, currency)}
                        </p>
                        <span className="shrink-0 text-[11px] font-semibold text-muted">
                          {challenge.pct}%
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar value={clampPct(challenge.pct)} height="sm" label={`${challenge.name} progress`} />
                      </div>
                      <p className="mt-2 text-[11.5px] text-muted">
                        {formatMoney(challenge.targetMinor, currency)} target · {challenge.savedCount}/{challenge.tileCount} tiles
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
