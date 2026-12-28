"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CircleAlert,
  CircleCheck,
  Copy,
  LoaderCircle,
  RotateCcw,
  Save,
  Wallet,
} from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Panel } from "@/components/ui/Panel";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { budgetTone } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import {
  clampPct,
  formatMoney,
  minorToInput,
  parseOptionalAmount,
  sanitizeAmountInput,
} from "@/lib/money";
import type { BudgetView, Category } from "@/lib/types";

function limitsFromBudget(budget: BudgetView, categories: Category[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const c of categories) {
    const existing = budget.categories.find((b) => b.categoryId === c.id);
    map[c.id] = existing && existing.limitMinor > 0 ? minorToInput(existing.limitMinor) : "";
  }
  return map;
}

function CurrencyInput({
  id,
  value,
  onChange,
  currencyPrefix,
  placeholder,
  disabled,
  invalid,
  labelledBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  currencyPrefix: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  labelledBy?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-xl border bg-surface px-2.5 transition focus-within:border-accent focus-within:shadow-[var(--ring)] sm:gap-1.5 sm:px-3",
        invalid ? "border-danger" : "border-line-strong",
      )}
    >
      <span className="shrink-0 text-[13px] font-bold text-muted" aria-hidden="true">
        {currencyPrefix}
      </span>
      <input
        id={id}
        aria-labelledby={labelledBy}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder ?? "0"}
        disabled={disabled}
        onChange={(e) => onChange(sanitizeAmountInput(e.target.value))}
        className="num h-[38px] w-full min-w-0 bg-transparent text-right text-[13.5px] font-bold text-ink outline-none placeholder:font-medium placeholder:text-muted/50 sm:text-[14px]"
      />
    </div>
  );
}

export function BudgetEditor({
  month,
  monthLabel,
  budget,
  categories,
  currency,
  monthIncomeMinor,
  spentByCategory,
  canCopy,
  prevMonthLabel,
  alerts,
}: {
  month: string;
  monthLabel: string;
  budget: BudgetView;
  categories: Category[];
  currency: string;
  monthIncomeMinor: number;
  spentByCategory: { categoryId: string; totalMinor: number }[];
  canCopy: boolean;
  prevMonthLabel: string;
  alerts: { notify50: boolean; notify80: boolean; notify100: boolean };
}) {
  const router = useRouter();
  const toast = useToast();
  const symbol = useMemo(() => {
    const parts = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  }, [currency]);

  const initialOverall = budget.overallLimitMinor > 0 ? minorToInput(budget.overallLimitMinor) : "";
  const initialSavings = budget.savingsTargetMinor > 0 ? minorToInput(budget.savingsTargetMinor) : "";
  const initialLimits = useMemo(() => limitsFromBudget(budget, categories), [budget, categories]);

  const [overall, setOverall] = useState(initialOverall);
  const [savings, setSavings] = useState(initialSavings);
  const [limits, setLimits] = useState<Record<string, string>>(initialLimits);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    overall !== initialOverall ||
    savings !== initialSavings ||
    categories.some((c) => (limits[c.id] ?? "") !== (initialLimits[c.id] ?? ""));

  const overallParsed = parseOptionalAmount(overall);
  const savingsParsed = parseOptionalAmount(savings);
  const limitParsed = useMemo(() => {
    const out: Record<string, ReturnType<typeof parseOptionalAmount>> = {};
    for (const c of categories) out[c.id] = parseOptionalAmount(limits[c.id] ?? "");
    return out;
  }, [categories, limits]);

  const spentMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of spentByCategory) map.set(row.categoryId, row.totalMinor);
    return map;
  }, [spentByCategory]);

  const limitsByCategory = useMemo(() => {
    const map = new Map(budget.categories.map((c) => [c.categoryId, c]));
    return map;
  }, [budget.categories]);

  const monthNet = monthIncomeMinor - budget.spentMinor;
  const overallPct = budget.overallLimitMinor > 0 ? budget.pct : 0;
  const overallTone = budgetTone(overallPct);
  const savingsPct =
    budget.savingsTargetMinor > 0 ? Math.round((monthNet / budget.savingsTargetMinor) * 100) : null;

  function resetForm() {
    setOverall(initialOverall);
    setSavings(initialSavings);
    setLimits(initialLimits);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (!overallParsed.ok) {
      setError(`Monthly spending limit: ${overallParsed.error}`);
      return;
    }
    if (!savingsParsed.ok) {
      setError(`Monthly savings target: ${savingsParsed.error}`);
      return;
    }
    const badCategory = categories.find((c) => !limitParsed[c.id]?.ok);
    if (badCategory) {
      const badParse = limitParsed[badCategory.id];
      const reason = badParse && !badParse.ok ? badParse.error : "enter a valid amount.";
      setError(`${badCategory.name} limit: ${reason}`);
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/budgets", {
        method: "PUT",
        body: {
          month,
          overallLimit: overall.trim(),
          savingsTarget: savings.trim(),
          categories: categories.map((c) => ({ categoryId: c.id, limit: (limits[c.id] ?? "").trim() })),
        },
      });
      const cleared =
        overallParsed.minor === 0 &&
        savingsParsed.minor === 0 &&
        categories.every((c) => {
          const parsed = limitParsed[c.id];
          return parsed?.ok && parsed.minor === 0;
        });
      toast.success(cleared ? `Budget cleared for ${monthLabel}.` : `Budget saved for ${monthLabel}.`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    if (copying) return;
    setCopying(true);
    setError(null);
    try {
      await apiFetch("/api/budgets/copy", { method: "POST", body: { month } });
      toast.success(`Copied the previous month's budget into ${monthLabel}.`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCopying(false);
    }
  }

  const alertRows = [
    { level: "50%", on: alerts.notify50, when: "Halfway nudge" },
    { level: "80%", on: alerts.notify80, when: "Slow-down warning" },
    { level: "100%", on: alerts.notify100, when: "Limit reached" },
  ];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {/* Sticky action bar */}
        <form id="budget-form" onSubmit={handleSubmit}>
          <div className="card sticky top-[68px] z-20 mb-4 flex flex-wrap items-center justify-between gap-2 p-3 lg:top-3">
            <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-ink">
              {dirty ? "Unsaved changes" : budget.exists ? "Plan is up to date" : "No plan for this month yet"}
            </p>
            <p className="text-[11.5px] text-muted">
              {dirty ? `Save to apply your ${monthLabel} plan.` : `Editing ${monthLabel}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canCopy && (
              <Button variant="secondary" size="sm" onClick={handleCopy} disabled={copying || saving}>
                {copying ? (
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                Copy {prevMonthLabel}
              </Button>
            )}
            {dirty && (
              <Button variant="ghost" size="sm" onClick={resetForm} disabled={saving}>
                <RotateCcw size={14} aria-hidden="true" />
                Reset
              </Button>
            )}
            <Button type="submit" size="sm" disabled={saving || (!dirty && budget.exists)}>
              {saving ? (
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Save size={14} aria-hidden="true" />
              )}
              {saving ? "Saving…" : "Save budget"}
            </Button>
          </div>
          </div>

          {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-[13px] font-medium leading-snug text-danger"
          >
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-4">
          <Panel
            title="Monthly plan"
            subtitle={`The big picture for ${monthLabel}. Leave a field blank if you don't want to track it.`}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="budget-overall" className="label">
                  Overall spending limit
                </label>
                <CurrencyInput
                  id="budget-overall"
                  value={overall}
                  onChange={setOverall}
                  currencyPrefix={symbol}
                  disabled={saving}
                  invalid={overall.length > 0 && !overallParsed.ok}
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Across all expense categories for {monthLabel}.
                </p>
                {overall.length > 0 && !overallParsed.ok && (
                  <p className="mt-1 text-[12px] font-medium text-danger">{overallParsed.error}</p>
                )}
              </div>
              <div>
                <label htmlFor="budget-savings" className="label">
                  Monthly savings target
                </label>
                <CurrencyInput
                  id="budget-savings"
                  value={savings}
                  onChange={setSavings}
                  currencyPrefix={symbol}
                  disabled={saving}
                  invalid={savings.length > 0 && !savingsParsed.ok}
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  The part of your income you&apos;d like to keep (income minus expenses).
                </p>
                {savings.length > 0 && !savingsParsed.ok && (
                  <p className="mt-1 text-[12px] font-medium text-danger">{savingsParsed.error}</p>
                )}
              </div>
            </div>
            <p className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
              Budgets are set fresh for each month — nothing carries over automatically. Use the form
              to plan, or copy last month&apos;s plan as a starting point.
            </p>
          </Panel>

          <Panel
            title="Category limits"
            subtitle="Optional caps that keep individual categories in check. Spending here is matched to this month only."
          >
            <ul className="divide-y divide-line">
              {categories.map((category) => {
                const spent = spentMap.get(category.id) ?? 0;
                const budgetCat = limitsByCategory.get(category.id);
                const parsed = limitParsed[category.id];
                const invalid = (limits[category.id] ?? "").length > 0 && parsed && !parsed.ok;
                const hasLimit = budgetCat !== undefined && budgetCat.limitMinor > 0;
                const labelId = `limit-label-${category.id}`;
                return (
                  <li key={category.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <span className="icon-badge mt-0.5 h-9 w-9 shrink-0 bg-surface-2 text-ink-2">
                        <CategoryIcon icon={category.icon} size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p id={labelId} className="truncate text-[13.5px] font-bold text-ink">
                              {category.name}
                            </p>
                            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted sm:text-[12px]">
                              Spent {formatMoney(spent, currency)} this month
                              {hasLimit && (
                                <>
                                  {" "}·{" "}
                                  <span className={budgetCat.over && budgetCat.pct > 100 ? "font-semibold text-danger" : "font-semibold text-ink-2"}>
                                    {budgetCat.remainingMinor < 0
                                      ? `${formatMoney(Math.abs(budgetCat.remainingMinor), currency)} over`
                                      : `${formatMoney(budgetCat.remainingMinor, currency)} left`}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                          <div className="w-full max-w-[180px] shrink-0 sm:w-[150px] sm:max-w-none">
                            <label htmlFor={`limit-${category.id}`} className="sr-only">
                              Monthly limit for {category.name}
                            </label>
                            <CurrencyInput
                              id={`limit-${category.id}`}
                              labelledBy={labelId}
                              value={limits[category.id] ?? ""}
                              onChange={(value) => setLimits((prev) => ({ ...prev, [category.id]: value }))}
                              currencyPrefix={symbol}
                              placeholder="No limit"
                              disabled={saving}
                              invalid={Boolean(invalid)}
                            />
                          </div>
                        </div>
                        {hasLimit && (
                          <div className="mt-2 max-w-[260px]">
                            <ProgressBar
                              value={clampPct(budgetCat.pct)}
                              tone={budgetCat.pct > 100 ? "danger" : budgetCat.pct >= 80 ? "warning" : "accent"}
                              height="xs"
                              label={`${category.name} limit used`}
                            />
                          </div>
                        )}
                        {invalid && parsed && !parsed.ok && (
                          <p className="mt-1 text-[11.5px] font-medium text-danger">{parsed.error}</p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
          </div>
        </form>
      </div>

      {/* Side summary */}
      <div className="space-y-4 lg:col-span-5">
        <Panel title="This month at a glance" subtitle={monthLabel}>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Spent so far</p>
                <p className="num mt-0.5 truncate text-[19px] font-extrabold text-ink">
                  {formatMoney(budget.spentMinor, currency)}
                </p>
              </div>
              <span className="icon-badge h-9 w-9 shrink-0 bg-surface text-ink-2">
                <Wallet size={17} aria-hidden="true" />
              </span>
            </div>

            {budget.overallLimitMinor > 0 ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink">
                    Spending limit {formatMoney(budget.overallLimitMinor, currency)}
                  </p>
                  <span
                    className={cn(
                      "badge",
                      overallTone === "over"
                        ? "bg-danger-soft text-danger"
                        : overallTone === "warn"
                          ? "bg-warning-soft text-warning"
                          : "bg-accent-soft text-accent-ink",
                    )}
                  >
                    {overallPct}%
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar
                    value={clampPct(overallPct)}
                    tone={overallTone === "over" ? "danger" : overallTone === "warn" ? "warning" : "accent"}
                    height="md"
                    label="Budget used"
                  />
                </div>
                <p className="mt-2 text-[12.5px] text-muted">
                  {budget.remainingMinor < 0 ? (
                    <span className="font-semibold text-danger">
                      {formatMoney(Math.abs(budget.remainingMinor), currency)} over the limit
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold text-ink-2">
                        {formatMoney(budget.remainingMinor, currency)}
                      </span>{" "}
                      still available
                    </>
                  )}
                </p>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-line-strong/70 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
                No overall spending limit set for {monthLabel}. Add one on the left to track how much
                of your budget is used.
              </p>
            )}

            {budget.savingsTargetMinor > 0 ? (
              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink">
                    Savings target {formatMoney(budget.savingsTargetMinor, currency)}
                  </p>
                  <span
                    className={cn(
                      "badge",
                      (savingsPct ?? 0) >= 100
                        ? "bg-accent text-on-accent"
                        : "bg-accent-soft text-accent-ink",
                    )}
                  >
                    {(savingsPct ?? 0) >= 100 && <CircleCheck size={12} aria-hidden="true" />}
                    {savingsPct}%
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar
                    value={clampPct(savingsPct ?? 0)}
                    tone="accent"
                    height="md"
                    label="Savings target progress"
                  />
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                  Kept {formatMoney(monthNet, currency)} so far (income {formatMoney(monthIncomeMinor, currency)} − expenses{" "}
                  {formatMoney(budget.spentMinor, currency)}).
                </p>
              </div>
            ) : (
              <p className="border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
                No savings target set. Add one to see how much of your income you&apos;re keeping this
                month.
              </p>
            )}
          </div>
        </Panel>

        <Panel
          title="Budget alerts"
          subtitle="Gentle, dismissible nudges on your dashboard"
          action={
            <span className="icon-badge h-8 w-8 bg-surface-2 text-ink-2">
              <Bell size={15} aria-hidden="true" />
            </span>
          }
        >
          <ul className="space-y-2">
            {alertRows.map((row) => (
              <li key={row.level} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="num flex h-9 w-11 items-center justify-center rounded-lg bg-surface text-[12px] font-extrabold text-ink shadow-sm">
                    {row.level}
                  </span>
                  <span className="text-[12.5px] font-semibold text-ink-2">{row.when}</span>
                </div>
                <span
                  className={
                    row.on
                      ? "badge bg-accent-soft text-accent-ink"
                      : "badge bg-surface text-muted ring-1 ring-line"
                  }
                >
                  {row.on ? "On" : "Off"}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            When spending crosses an enabled threshold, a banner appears on your dashboard — only
            once per threshold per month, and always dismissible.
          </p>
          <Link href="/settings#notifications" className="link mt-2 inline-block text-[12.5px]">
            Manage alert preferences
          </Link>
        </Panel>
      </div>
    </div>
  );
}
