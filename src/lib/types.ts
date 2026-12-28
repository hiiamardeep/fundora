import type { PaymentMethod, TxType } from "./catalog";

export type ThemePreference = "light" | "dark" | "system";

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: ThemePreference;
  notify50: boolean;
  notify80: boolean;
  notify100: boolean;
  isDemo: boolean;
  hasPassword: boolean;
  isAdmin: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  type: TxType;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface TransactionItem {
  id: string;
  type: TxType;
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  date: string;
  paymentMethod: PaymentMethod;
  note: string;
  createdAt: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  totalMinor: number;
  count: number;
  pct: number;
}

export interface MonthPoint {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface BudgetCategoryView {
  categoryId: string;
  name: string;
  icon: string;
  limitMinor: number;
  spentMinor: number;
  remainingMinor: number;
  pct: number;
  over: boolean;
}

export interface BudgetView {
  month: string;
  exists: boolean;
  overallLimitMinor: number;
  savingsTargetMinor: number;
  spentMinor: number;
  remainingMinor: number;
  pct: number;
  categories: BudgetCategoryView[];
}

export interface BudgetAlertState {
  level: 50 | 80 | 100;
  pct: number;
  spentMinor: number;
  limitMinor: number;
  remainingMinor: number;
  daysLeft: number;
}

export interface ChallengeTile {
  id: string;
  position: number;
  amountMinor: number;
  saved: boolean;
  savedAt: string | null;
}

export interface ChallengeEventItem {
  id: string;
  action: string;
  amountMinor: number;
  tilePosition: number | null;
  when: string;
  at: string;
}

export interface ChallengeSummary {
  id: string;
  name: string;
  template: string;
  targetMinor: number;
  theme: string;
  status: "active" | "paused" | "completed";
  createdAt: string;
  completedAt: string | null;
  tileCount: number;
  savedCount: number;
  savedMinor: number;
  pct: number;
}

export interface ChallengeDetail extends ChallengeSummary {
  tiles: ChallengeTile[];
  events: ChallengeEventItem[];
}

export interface GoalEntry {
  id: string;
  amountMinor: number;
  note: string;
  date: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  name: string;
  targetMinor: number;
  targetDate: string | null;
  icon: string;
  color: string;
  createdAt: string;
  savedMinor: number;
  pct: number;
  completed: boolean;
  entries: GoalEntry[];
}

export interface GoalInput {
  name: string;
  targetMinor: number;
  targetDate: string | null;
  icon: string;
  color: string;
}

export interface InsightItem {
  id: string;
  tone: "positive" | "warning" | "info";
  text: string;
}

export interface AnalyticsCategoryRow extends CategoryBreakdownItem {
  prevMinor: number;
  changeMinor: number;
}

export interface AnalyticsData {
  months: number;
  endMonth: string;
  series: MonthPoint[];
  current: { month: string; incomeMinor: number; expenseMinor: number; netMinor: number; savingsRate: number | null; txCount: number; expenseCount: number; incomeCount: number };
  previous: { month: string; incomeMinor: number; expenseMinor: number; netMinor: number; savingsRate: number | null; expenseCount: number };
  highestCategory: { name: string; icon: string; totalMinor: number; pct: number } | null;
  avgDailyExpenseMinor: number | null;
  monthProgressDays: number;
  daysInMonth: number;
  categories: AnalyticsCategoryRow[];
  insights: InsightItem[];
  hasEnoughForInsights: boolean;
}
