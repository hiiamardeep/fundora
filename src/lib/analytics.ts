import type { AnalyticsCategoryRow, InsightItem } from "./types";

export interface TxLike {
  type: string;
  amountMinor: number;
}

export interface Totals {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  incomeCount: number;
  expenseCount: number;
  txCount: number;
}

export function summarize(transactions: TxLike[]): Totals {
  let incomeMinor = 0;
  let expenseMinor = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  for (const tx of transactions) {
    if (tx.type === "income") {
      incomeMinor += tx.amountMinor;
      incomeCount += 1;
    } else if (tx.type === "expense") {
      expenseMinor += tx.amountMinor;
      expenseCount += 1;
    }
  }
  return {
    incomeMinor,
    expenseMinor,
    netMinor: incomeMinor - expenseMinor,
    incomeCount,
    expenseCount,
    txCount: incomeCount + expenseCount,
  };
}

/** Net savings as a percentage of income. null when there is no income. */
export function savingsRate(incomeMinor: number, expenseMinor: number): number | null {
  if (incomeMinor <= 0) return null;
  return Math.round(((incomeMinor - expenseMinor) / incomeMinor) * 100);
}

/** Round a chart maximum up to a friendly gridline value. */
export function niceCeiling(value: number): number {
  if (value <= 0) return 0;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const fraction = value / base;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const nice = steps.find((step) => fraction <= step + 1e-9) ?? 10;
  return nice * base;
}

export const INSIGHT_MIN_DIFF_MINOR = 50_000; // ₹500 — ignores noise from small swings

export interface InsightInput {
  current: Totals;
  previous: { incomeMinor: number; expenseMinor: number; netMinor: number; expenseCount: number };
  categories: AnalyticsCategoryRow[];
  highest: { name: string; totalMinor: number; pct: number } | null;
  budget: { limitMinor: number; spentMinor: number; pct: number } | null;
  daysLeftInMonth: number;
  formatMoney: (minor: number) => string;
}

/**
 * Generate strictly data-backed observations. An insight is only produced when
 * both months hold enough real transactions to compare honestly.
 */
export function buildInsights(input: InsightInput): InsightItem[] {
  const { current, previous, categories, highest, budget, daysLeftInMonth, formatMoney } = input;
  const insights: InsightItem[] = [];

  const canCompareMonths =
    current.expenseCount >= 3 && previous.expenseCount >= 3;

  if (canCompareMonths) {
    const increases = categories
      .filter((c) => {
        const diff = c.totalMinor - c.prevMinor;
        if (c.prevMinor <= 0 || diff < INSIGHT_MIN_DIFF_MINOR) return false;
        return diff >= c.prevMinor * 0.1;
      })
      .sort((a, b) => b.totalMinor - b.prevMinor - (a.totalMinor - a.prevMinor))
      .slice(0, 2);

    for (const cat of increases) {
      const diff = cat.totalMinor - cat.prevMinor;
      insights.push({
        id: `cat-up-${cat.categoryId}`,
        tone: "warning",
        text: `You spent ${formatMoney(diff)} more on ${cat.name.toLowerCase()} this month than last month.`,
      });
    }

    const decrease = categories
      .filter((c) => {
        const diff = c.prevMinor - c.totalMinor;
        if (c.prevMinor < INSIGHT_MIN_DIFF_MINOR || diff < INSIGHT_MIN_DIFF_MINOR) return false;
        return diff >= c.prevMinor * 0.2;
      })
      .sort((a, b) => b.prevMinor - b.totalMinor - (a.prevMinor - a.totalMinor))[0];

    if (decrease) {
      const diff = decrease.prevMinor - decrease.totalMinor;
      insights.push({
        id: `cat-down-${decrease.categoryId}`,
        tone: "positive",
        text: `Nice — you spent ${formatMoney(diff)} less on ${decrease.name.toLowerCase()} than last month.`,
      });
    }
  }

  const canCompareSavings = current.incomeMinor > 0 && previous.incomeMinor > 0;
  if (canCompareSavings) {
    const curNet = current.netMinor;
    const prevNet = previous.netMinor;

    if (prevNet > 0 && curNet > 0) {
      const pct = Math.round(((curNet - prevNet) / prevNet) * 100);
      if (pct >= 1) {
        insights.push({
          id: "savings-up",
          tone: "positive",
          text: `Your savings increased by ${pct}% compared to last month.`,
        });
      } else if (pct <= -1) {
        insights.push({
          id: "savings-down",
          tone: "warning",
          text: `Your savings decreased by ${Math.abs(pct)}% compared to last month.`,
        });
      }
    } else if (prevNet > 0 && curNet <= 0) {
      insights.push({
        id: "savings-negative",
        tone: "warning",
        text: `You spent more than you earned this month, after saving ${formatMoney(prevNet)} last month.`,
      });
    } else if (prevNet <= 0 && curNet > 0) {
      insights.push({
        id: "savings-recovered",
        tone: "positive",
        text: `You moved from overspending to saving ${formatMoney(curNet)} this month.`,
      });
    }
  }

  if (budget && budget.limitMinor > 0) {
    if (budget.pct >= 100) {
      const over = budget.spentMinor - budget.limitMinor;
      insights.push({
        id: "budget-over",
        tone: "warning",
        text:
          over > 0
            ? `You've gone over your monthly budget by ${formatMoney(over)}.`
            : "You've reached your monthly budget limit.",
      });
    } else if (budget.pct >= 80) {
      insights.push({
        id: "budget-near",
        tone: "warning",
        text: `You've used ${budget.pct}% of your monthly budget${daysLeftInMonth > 0 ? ` with ${daysLeftInMonth} ${daysLeftInMonth === 1 ? "day" : "days"} to go` : ""}.`,
      });
    }
  }

  if (highest && current.expenseCount >= 5 && highest.pct >= 30) {
    insights.push({
      id: "top-category",
      tone: "info",
      text: `${highest.name} was your biggest expense this month at ${formatMoney(highest.totalMinor)} (${highest.pct}% of spending).`,
    });
  }

  return insights.slice(0, 5);
}

/** Budget health used for colors: on track, caution, or over. */
export function budgetTone(pct: number): "ok" | "warn" | "over" {
  if (pct >= 100) return "over";
  if (pct >= 80) return "warn";
  return "ok";
}
