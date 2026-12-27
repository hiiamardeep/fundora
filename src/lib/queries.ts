import { getDb, newId, nowIso } from "./db";
import {
  GOAL_COLOR_KEYS,
  GOAL_ICON_SET,
  type PaymentMethod,
  type TxType,
} from "./catalog";
import {
  addMonthsToKey,
  daysInMonthKey,
  formatTimestamp,
  lastNMonths,
  monthKeyFromDate,
  monthKeyOf,
  monthRange,
} from "./dates";
import { formatMoney, progressPct } from "./money";
import {
  CHALLENGE_TEMPLATES,
  CUSTOM_TEMPLATE_KEY,
  CUSTOM_TILE_MAX,
  CUSTOM_TILE_MIN,
  buildCustomTiles,
  isChallengeTheme,
} from "./challenges";
import { buildInsights, savingsRate, type Totals } from "./analytics";
import type {
  AnalyticsCategoryRow,
  AnalyticsData,
  BudgetAlertState,
  BudgetCategoryView,
  BudgetView,
  Category,
  CategoryBreakdownItem,
  ChallengeDetail,
  ChallengeEventItem,
  ChallengeSummary,
  ChallengeTile,
  Goal,
  GoalEntry,
  MonthPoint,
  TransactionItem,
  User,
} from "./types";

/* ---------------------------------- types ---------------------------------- */

interface CategoryRow {
  id: string;
  type: TxType;
  name: string;
  icon: string;
  sort_order: number;
}

interface TxRow {
  id: string;
  type: TxType;
  amount_minor: number;
  category_id: string;
  date: string;
  payment_method: PaymentMethod;
  note: string;
  created_at: string;
  category_name: string;
  category_icon: string;
}

interface BudgetRow {
  id: string;
  month: string;
  overall_limit_minor: number;
  savings_target_minor: number;
}

interface ChallengeRow {
  id: string;
  name: string;
  template: string;
  target_minor: number;
  theme: string;
  status: "active" | "paused" | "completed";
  created_at: string;
  completed_at: string | null;
  tile_count: number;
  saved_count: number;
  saved_minor: number;
}

/* -------------------------------- categories ------------------------------- */

export function getCategories(userId: string): Category[] {
  const rows = getDb()
    .prepare(
      `SELECT id, type, name, icon, sort_order FROM categories
       WHERE user_id = ?
       ORDER BY CASE type WHEN 'income' THEN 0 ELSE 1 END, sort_order, name`,
    )
    .all(userId) as CategoryRow[];
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    icon: r.icon,
    sortOrder: r.sort_order,
  }));
}

export function getCategory(userId: string, id: string): Category | null {
  const row = getDb()
    .prepare(
      "SELECT id, type, name, icon, sort_order FROM categories WHERE id = ? AND user_id = ?",
    )
    .get(id, userId) as CategoryRow | undefined;
  if (!row) return null;
  return { id: row.id, type: row.type, name: row.name, icon: row.icon, sortOrder: row.sort_order };
}

export function getCategoryUsageCount(userId: string, categoryId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM transactions WHERE user_id = ? AND category_id = ?")
    .get(userId, categoryId) as { count: number };
  return row.count;
}

/* ------------------------------- transactions ------------------------------ */

function mapTx(row: TxRow): TransactionItem {
  return {
    id: row.id,
    type: row.type,
    amountMinor: row.amount_minor,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryIcon: row.category_icon,
    date: row.date,
    paymentMethod: row.payment_method,
    note: row.note,
    createdAt: row.created_at,
  };
}

export interface TxFilter {
  type?: TxType;
  categoryId?: string;
  from?: string;
  to?: string;
  q?: string;
  sort?: "newest" | "oldest";
  page?: number;
  pageSize?: number;
}

export interface TxPage {
  items: TransactionItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totals: { incomeMinor: number; expenseMinor: number };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function listTransactions(userId: string, filter: TxFilter = {}): TxPage {
  const where: string[] = ["t.user_id = ?"];
  const params: (string | number)[] = [userId];

  if (filter.type === "income" || filter.type === "expense") {
    where.push("t.type = ?");
    params.push(filter.type);
  }
  if (filter.categoryId) {
    where.push("t.category_id = ?");
    params.push(filter.categoryId);
  }
  if (filter.from) {
    where.push("t.date >= ?");
    params.push(filter.from);
  }
  if (filter.to) {
    where.push("t.date <= ?");
    params.push(filter.to);
  }
  if (filter.q && filter.q.trim()) {
    const like = `%${escapeLike(filter.q.trim().slice(0, 80))}%`;
    where.push("(t.note LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }

  const clause = where.join(" AND ");
  const pageSize = Math.min(Math.max(filter.pageSize ?? 20, 1), 100);
  const db = getDb();

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total FROM transactions t JOIN categories c ON c.id = t.category_id WHERE ${clause}`,
    )
    .get(...params) as { total: number };
  const total = countRow.total;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(filter.page ?? 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  const order = filter.sort === "oldest" ? "ASC" : "DESC";
  const rows = db
    .prepare(
      `SELECT t.id, t.type, t.amount_minor, t.category_id, t.date, t.payment_method, t.note,
              t.created_at, c.name AS category_name, c.icon AS category_icon
       FROM transactions t JOIN categories c ON c.id = t.category_id
       WHERE ${clause}
       ORDER BY t.date ${order}, t.created_at ${order}, t.id ${order}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset) as TxRow[];

  const totalsRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor ELSE 0 END), 0) AS expense
       FROM transactions t JOIN categories c ON c.id = t.category_id WHERE ${clause}`,
    )
    .get(...params) as { income: number; expense: number };

  return {
    items: rows.map(mapTx),
    total,
    page,
    pageSize,
    totalPages,
    totals: { incomeMinor: totalsRow.income, expenseMinor: totalsRow.expense },
  };
}

export function getRecentTransactions(userId: string, limit = 6): TransactionItem[] {
  return listTransactions(userId, { pageSize: limit }).items;
}

/** Totals for one user across all time or an inclusive date range. */
export function getTotals(userId: string, from?: string, to?: string): Totals {
  const where = ["user_id = ?"];
  const params: string[] = [userId];
  if (from) {
    where.push("date >= ?");
    params.push(from);
  }
  if (to) {
    where.push("date <= ?");
    params.push(to);
  }
  const row = getDb()
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense_minor,
         COALESCE(SUM(CASE WHEN type = 'income' THEN 1 ELSE 0 END), 0) AS income_count,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN 1 ELSE 0 END), 0) AS expense_count
       FROM transactions WHERE ${where.join(" AND ")}`,
    )
    .get(...params) as {
    income_minor: number;
    expense_minor: number;
    income_count: number;
    expense_count: number;
  };
  return {
    incomeMinor: row.income_minor,
    expenseMinor: row.expense_minor,
    netMinor: row.income_minor - row.expense_minor,
    incomeCount: row.income_count,
    expenseCount: row.expense_count,
    txCount: row.income_count + row.expense_count,
  };
}

export function getMonthlySeries(userId: string, months: string[]): MonthPoint[] {
  if (months.length === 0) return [];
  const first = months[0];
  const last = months[months.length - 1];
  const from = monthRange(first).from;
  const to = monthRange(last).to;
  const rows = getDb()
    .prepare(
      `SELECT substr(date, 1, 7) AS month,
              COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income,
              COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense
       FROM transactions
       WHERE user_id = ? AND date >= ? AND date <= ?
       GROUP BY substr(date, 1, 7)`,
    )
    .all(userId, from, to) as { month: string; income: number; expense: number }[];

  const map = new Map(rows.map((r) => [r.month, r]));
  return months.map((month) => {
    const row = map.get(month);
    const incomeMinor = row?.income ?? 0;
    const expenseMinor = row?.expense ?? 0;
    return { month, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
  });
}

export function getCategoryBreakdown(
  userId: string,
  from: string,
  to: string,
  type: TxType = "expense",
): CategoryBreakdownItem[] {
  const rows = getDb()
    .prepare(
      `SELECT c.id AS category_id, c.name, c.icon,
              SUM(t.amount_minor) AS total, COUNT(*) AS count
       FROM transactions t JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.type = ? AND t.date >= ? AND t.date <= ?
       GROUP BY c.id
       ORDER BY total DESC, c.name ASC`,
    )
    .all(userId, type, from, to) as {
    category_id: string;
    name: string;
    icon: string;
    total: number;
    count: number;
  }[];

  const grand = rows.reduce((sum, r) => sum + r.total, 0);
  return rows.map((r) => ({
    categoryId: r.category_id,
    name: r.name,
    icon: r.icon,
    totalMinor: r.total,
    count: r.count,
    pct: grand > 0 ? Math.round((r.total / grand) * 100) : 0,
  }));
}

/* ---------------------------------- budgets -------------------------------- */

export function getBudgetView(userId: string, month: string): BudgetView {
  const db = getDb();
  const range = monthRange(month);
  const spentRow = db
    .prepare(
      "SELECT COALESCE(SUM(amount_minor), 0) AS spent FROM transactions WHERE user_id = ? AND type = 'expense' AND date >= ? AND date <= ?",
    )
    .get(userId, range.from, range.to) as { spent: number };
  const spentMinor = spentRow.spent;

  const budget = db
    .prepare(
      "SELECT id, month, overall_limit_minor, savings_target_minor FROM budgets WHERE user_id = ? AND month = ?",
    )
    .get(userId, month) as BudgetRow | undefined;

  if (!budget) {
    return {
      month,
      exists: false,
      overallLimitMinor: 0,
      savingsTargetMinor: 0,
      spentMinor,
      remainingMinor: -spentMinor,
      pct: 0,
      categories: [],
    };
  }

  const catRows = db
    .prepare(
      `SELECT bc.category_id, c.name, c.icon, bc.limit_minor, c.sort_order,
              COALESCE((
                SELECT SUM(t.amount_minor) FROM transactions t
                WHERE t.user_id = ? AND t.type = 'expense' AND t.category_id = bc.category_id
                  AND t.date >= ? AND t.date <= ?
              ), 0) AS spent_minor
       FROM budget_categories bc JOIN categories c ON c.id = bc.category_id
       WHERE bc.budget_id = ?
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all(userId, range.from, range.to, budget.id) as {
    category_id: string;
    name: string;
    icon: string;
    limit_minor: number;
    sort_order: number;
    spent_minor: number;
  }[];

  const categories: BudgetCategoryView[] = catRows.map((row) => {
    const remainingMinor = row.limit_minor - row.spent_minor;
    return {
      categoryId: row.category_id,
      name: row.name,
      icon: row.icon,
      limitMinor: row.limit_minor,
      spentMinor: row.spent_minor,
      remainingMinor,
      pct: progressPct(row.spent_minor, row.limit_minor),
      over: row.spent_minor > row.limit_minor,
    };
  });

  const exists =
    budget.overall_limit_minor > 0 ||
    budget.savings_target_minor > 0 ||
    categories.length > 0;

  return {
    month,
    exists,
    overallLimitMinor: budget.overall_limit_minor,
    savingsTargetMinor: budget.savings_target_minor,
    spentMinor,
    remainingMinor: budget.overall_limit_minor - spentMinor,
    pct: progressPct(spentMinor, budget.overall_limit_minor),
    categories,
  };
}

export interface BudgetSaveInput {
  month: string;
  overallLimitMinor: number;
  savingsTargetMinor: number;
  categories: { categoryId: string; limitMinor: number }[];
}

export type BudgetSaveResult = { ok: true; budget: BudgetView } | { ok: false; error: string };

export function saveBudget(userId: string, input: BudgetSaveInput): BudgetSaveResult {
  const db = getDb();

  // Verify every category belongs to this user and is an expense category.
  const owned = new Set(
    (
      db
        .prepare("SELECT id FROM categories WHERE user_id = ? AND type = 'expense'")
        .all(userId) as { id: string }[]
    ).map((r) => r.id),
  );
  for (const item of input.categories) {
    if (!owned.has(item.categoryId)) {
      return { ok: false, error: "One of the selected categories is not available." };
    }
  }

  const cleanCats = input.categories.filter((c) => c.limitMinor > 0);
  const now = nowIso();

  const run = db.transaction(() => {
    const existing = db
      .prepare("SELECT id FROM budgets WHERE user_id = ? AND month = ?")
      .get(userId, input.month) as { id: string } | undefined;

    const isEmpty =
      input.overallLimitMinor <= 0 && input.savingsTargetMinor <= 0 && cleanCats.length === 0;

    if (isEmpty) {
      if (existing) db.prepare("DELETE FROM budgets WHERE id = ?").run(existing.id);
      return;
    }

    let budgetId: string;
    if (existing) {
      budgetId = existing.id;
      db.prepare(
        "UPDATE budgets SET overall_limit_minor = ?, savings_target_minor = ?, updated_at = ? WHERE id = ?",
      ).run(input.overallLimitMinor, input.savingsTargetMinor, now, budgetId);
    } else {
      budgetId = newId();
      db.prepare(
        `INSERT INTO budgets (id, user_id, month, overall_limit_minor, savings_target_minor, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(budgetId, userId, input.month, input.overallLimitMinor, input.savingsTargetMinor, now, now);
    }

    db.prepare("DELETE FROM budget_categories WHERE budget_id = ?").run(budgetId);
    const insert = db.prepare(
      "INSERT INTO budget_categories (id, budget_id, category_id, limit_minor) VALUES (?, ?, ?, ?)",
    );
    for (const cat of cleanCats) {
      insert.run(newId(), budgetId, cat.categoryId, cat.limitMinor);
    }
  });
  run();

  return { ok: true, budget: getBudgetView(userId, input.month) };
}

/** Copy the previous month's budget (limits + savings target) into `month`. */
export function copyBudgetFromPrevious(userId: string, month: string): BudgetSaveResult {
  const prevMonth = addMonthsToKey(month, -1);
  const db = getDb();
  const prev = db
    .prepare(
      "SELECT id, overall_limit_minor, savings_target_minor FROM budgets WHERE user_id = ? AND month = ?",
    )
    .get(userId, prevMonth) as BudgetRow | undefined;
  if (!prev) return { ok: false, error: "There is no budget from the previous month to copy." };

  const cats = db
    .prepare("SELECT category_id, limit_minor FROM budget_categories WHERE budget_id = ?")
    .all(prev.id) as { category_id: string; limit_minor: number }[];

  return saveBudget(userId, {
    month,
    overallLimitMinor: prev.overall_limit_minor,
    savingsTargetMinor: prev.savings_target_minor,
    categories: cats.map((c) => ({ categoryId: c.category_id, limitMinor: c.limit_minor })),
  });
}

export function getBudgetAlert(
  user: Pick<User, "notify50" | "notify80" | "notify100">,
  budget: BudgetView,
  now: Date = new Date(),
): BudgetAlertState | null {
  if (!budget.exists || budget.overallLimitMinor <= 0) return null;
  const pct = budget.pct;
  const thresholds: { level: 50 | 80 | 100; enabled: boolean }[] = [
    { level: 100, enabled: user.notify100 },
    { level: 80, enabled: user.notify80 },
    { level: 50, enabled: user.notify50 },
  ];
  const hit = thresholds.find((t) => t.enabled && pct >= t.level);
  if (!hit) return null;
  const daysInMonth = daysInMonthKey(budget.month);
  const dayOfMonth = now.getDate();
  return {
    level: hit.level,
    pct,
    spentMinor: budget.spentMinor,
    limitMinor: budget.overallLimitMinor,
    remainingMinor: budget.overallLimitMinor - budget.spentMinor,
    daysLeft: Math.max(0, daysInMonth - dayOfMonth),
  };
}

/* -------------------------------- challenges ------------------------------- */

function mapChallengeSummary(row: ChallengeRow): ChallengeSummary {
  return {
    id: row.id,
    name: row.name,
    template: row.template,
    targetMinor: row.target_minor,
    theme: row.theme,
    status: row.status,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    tileCount: row.tile_count,
    savedCount: row.saved_count,
    savedMinor: row.saved_minor,
    pct: progressPct(row.saved_minor, row.target_minor),
  };
}

const CHALLENGE_SELECT = `
  SELECT ch.id, ch.name, ch.template, ch.target_minor, ch.theme, ch.status,
         ch.created_at, ch.completed_at,
         COUNT(t.id) AS tile_count,
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS saved_count,
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN t.amount_minor ELSE 0 END), 0) AS saved_minor
  FROM challenges ch LEFT JOIN challenge_tiles t ON t.challenge_id = ch.id
`;

export function listChallenges(userId: string): ChallengeSummary[] {
  const rows = getDb()
    .prepare(
      `${CHALLENGE_SELECT}
       WHERE ch.user_id = ?
       GROUP BY ch.id
       ORDER BY CASE ch.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
                COALESCE(ch.completed_at, ch.updated_at) DESC`,
    )
    .all(userId) as ChallengeRow[];
  return rows.map(mapChallengeSummary);
}

export function getChallengeDetail(userId: string, challengeId: string): ChallengeDetail | null {
  const db = getDb();
  const row = db
    .prepare(`${CHALLENGE_SELECT} WHERE ch.user_id = ? AND ch.id = ? GROUP BY ch.id`)
    .get(userId, challengeId) as ChallengeRow | undefined;
  if (!row) return null;

  const tiles = db
    .prepare(
      "SELECT id, position, amount_minor, saved_at FROM challenge_tiles WHERE challenge_id = ? ORDER BY position ASC",
    )
    .all(challengeId) as { id: string; position: number; amount_minor: number; saved_at: string | null }[];

  const events = db
    .prepare(
      "SELECT id, action, amount_minor, tile_position, created_at FROM challenge_events WHERE challenge_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 60",
    )
    .all(challengeId) as {
    id: string;
    action: string;
    amount_minor: number;
    tile_position: number | null;
    created_at: string;
  }[];

  const mappedTiles: ChallengeTile[] = tiles.map((t) => ({
    id: t.id,
    position: t.position,
    amountMinor: t.amount_minor,
    saved: t.saved_at !== null,
    savedAt: t.saved_at,
  }));

  const mappedEvents: ChallengeEventItem[] = events.map((e) => ({
    id: e.id,
    action: e.action,
    amountMinor: e.amount_minor,
    tilePosition: e.tile_position,
    when: formatTimestamp(e.created_at),
    at: e.created_at,
  }));

  return { ...mapChallengeSummary(row), tiles: mappedTiles, events: mappedEvents };
}

function addChallengeEvent(
  challengeId: string,
  action: string,
  amountMinor = 0,
  tilePosition: number | null = null,
): void {
  getDb()
    .prepare(
      "INSERT INTO challenge_events (id, challenge_id, action, amount_minor, tile_position, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(newId(), challengeId, action, amountMinor, tilePosition, nowIso());
}

export interface CreateChallengeInput {
  template: string;
  name?: string;
  theme?: string;
  targetMinor?: number;
  tileCount?: number;
  currency: string;
}

export type ChallengeCreateResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export function createChallenge(userId: string, input: CreateChallengeInput): ChallengeCreateResult {
  const db = getDb();
  let templateKey = input.template;
  let tileAmounts: number[];
  let defaultTheme: string;

  if (templateKey === CUSTOM_TEMPLATE_KEY) {
    const target = input.targetMinor ?? 0;
    const count = input.tileCount ?? 0;
    if (!Number.isInteger(target) || target <= 0) {
      return { ok: false, error: "Enter a valid target amount." };
    }
    if (target > 1_000_000_000_000) {
      return { ok: false, error: "Target amount is too large." };
    }
    if (!Number.isInteger(count) || count < CUSTOM_TILE_MIN || count > CUSTOM_TILE_MAX) {
      return { ok: false, error: `Choose between ${CUSTOM_TILE_MIN} and ${CUSTOM_TILE_MAX} tiles.` };
    }
    if (target < count) {
      return { ok: false, error: "Target is too small for that many tiles." };
    }
    tileAmounts = buildCustomTiles(target, count);
    defaultTheme = "golden_classic";
  } else {
    const def = CHALLENGE_TEMPLATES.find((t) => t.key === input.template);
    if (!def) return { ok: false, error: "That challenge template is not available." };
    templateKey = def.key;
    tileAmounts = def.tileAmountsMinor;
    defaultTheme = def.defaultTheme;
  }

  const targetMinor = tileAmounts.reduce((sum, n) => sum + n, 0);
  const theme = isChallengeTheme(input.theme) ? input.theme : defaultTheme;
  const rawName = (input.name ?? "").trim().slice(0, 60);
  const name = rawName || `${formatMoney(targetMinor, input.currency)} Savings Challenge`;
  const now = nowIso();
  const challengeId = newId();

  const activeCount = (
    db
      .prepare("SELECT COUNT(*) AS count FROM challenges WHERE user_id = ? AND status != 'completed'")
      .get(userId) as { count: number }
  ).count;
  if (activeCount >= 30) {
    return { ok: false, error: "You already have 30 open challenges. Complete or delete one first." };
  }

  const run = db.transaction(() => {
    db.prepare(
      `INSERT INTO challenges (id, user_id, name, template, target_minor, theme, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    ).run(challengeId, userId, name, templateKey, targetMinor, theme, now, now);
    const insertTile = db.prepare(
      "INSERT INTO challenge_tiles (id, challenge_id, position, amount_minor) VALUES (?, ?, ?, ?)",
    );
    tileAmounts.forEach((amount, index) => insertTile.run(newId(), challengeId, index + 1, amount));
    addChallengeEvent(challengeId, "created");
  });
  run();

  return { ok: true, id: challengeId };
}

export type ChallengeActionResult =
  | { ok: true; detail: ChallengeDetail }
  | { ok: false; status: number; error: string };

export function setChallengeTile(
  userId: string,
  challengeId: string,
  tileId: string,
  saved: boolean,
): ChallengeActionResult {
  const db = getDb();
  const now = nowIso();

  const run = db.transaction((): ChallengeActionResult => {
    const challenge = db
      .prepare("SELECT id, status FROM challenges WHERE id = ? AND user_id = ?")
      .get(challengeId, userId) as { id: string; status: string } | undefined;
    if (!challenge) return { ok: false, status: 404, error: "Challenge not found." };
    if (challenge.status === "paused") {
      return { ok: false, status: 409, error: "This challenge is paused. Resume it to keep saving." };
    }

    const tile = db
      .prepare("SELECT id, position, amount_minor, saved_at FROM challenge_tiles WHERE id = ? AND challenge_id = ?")
      .get(tileId, challengeId) as
      | { id: string; position: number; amount_minor: number; saved_at: string | null }
      | undefined;
    if (!tile) return { ok: false, status: 404, error: "Tile not found." };

    if (saved && tile.saved_at === null) {
      db.prepare("UPDATE challenge_tiles SET saved_at = ? WHERE id = ?").run(now, tile.id);
      addChallengeEvent(challengeId, "saved", tile.amount_minor, tile.position);

      const remaining = db
        .prepare("SELECT COUNT(*) AS count FROM challenge_tiles WHERE challenge_id = ? AND saved_at IS NULL")
        .get(challengeId) as { count: number };

      if (remaining.count === 0) {
        db.prepare(
          "UPDATE challenges SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?",
        ).run(now, now, challengeId);
        addChallengeEvent(challengeId, "completed");
      } else {
        db.prepare("UPDATE challenges SET updated_at = ? WHERE id = ?").run(now, challengeId);
      }
    } else if (!saved && tile.saved_at !== null) {
      db.prepare("UPDATE challenge_tiles SET saved_at = NULL WHERE id = ?").run(tile.id);
      addChallengeEvent(challengeId, "unsaved", tile.amount_minor, tile.position);
      if (challenge.status === "completed") {
        // Reopen a completed challenge when a tile is unmarked.
        db.prepare(
          "UPDATE challenges SET status = 'active', completed_at = NULL, updated_at = ? WHERE id = ?",
        ).run(now, challengeId);
      } else {
        db.prepare("UPDATE challenges SET updated_at = ? WHERE id = ?").run(now, challengeId);
      }
    }
    return { ok: true, detail: getChallengeDetail(userId, challengeId)! };
  });

  return run();
}

export function changeChallengeStatus(
  userId: string,
  challengeId: string,
  action: "pause" | "resume" | "reset" | "delete",
): ChallengeActionResult | { ok: true; deleted: true } {
  const db = getDb();
  const now = nowIso();

  const run = db.transaction(():
    | ChallengeActionResult
    | { ok: true; deleted: true } => {
    const challenge = db
      .prepare("SELECT id, status FROM challenges WHERE id = ? AND user_id = ?")
      .get(challengeId, userId) as { id: string; status: string } | undefined;
    if (!challenge) return { ok: false, status: 404, error: "Challenge not found." };

    if (action === "delete") {
      db.prepare("DELETE FROM challenges WHERE id = ?").run(challengeId);
      return { ok: true, deleted: true };
    }

    if (action === "pause") {
      if (challenge.status !== "active") {
        return { ok: false, status: 409, error: "Only active challenges can be paused." };
      }
      db.prepare("UPDATE challenges SET status = 'paused', updated_at = ? WHERE id = ?").run(now, challengeId);
      addChallengeEvent(challengeId, "paused");
    } else if (action === "resume") {
      if (challenge.status !== "paused") {
        return { ok: false, status: 409, error: "Only paused challenges can be resumed." };
      }
      db.prepare("UPDATE challenges SET status = 'active', updated_at = ? WHERE id = ?").run(now, challengeId);
      addChallengeEvent(challengeId, "resumed");
    } else {
      db.prepare("UPDATE challenge_tiles SET saved_at = NULL WHERE challenge_id = ?").run(challengeId);
      db.prepare("DELETE FROM challenge_events WHERE challenge_id = ?").run(challengeId);
      db.prepare(
        "UPDATE challenges SET status = 'active', completed_at = NULL, updated_at = ? WHERE id = ?",
      ).run(now, challengeId);
      addChallengeEvent(challengeId, "reset");
    }
    return { ok: true, detail: getChallengeDetail(userId, challengeId)! };
  });

  return run();
}

/* ----------------------------------- goals --------------------------------- */

interface GoalRow {
  id: string;
  name: string;
  target_minor: number;
  target_date: string | null;
  icon: string;
  color: string;
  created_at: string;
  saved_minor: number;
}

interface GoalEntryRow {
  id: string;
  goal_id: string;
  amount_minor: number;
  note: string;
  date: string;
  created_at: string;
}

function mapGoalEntry(row: GoalEntryRow): GoalEntry {
  return {
    id: row.id,
    amountMinor: row.amount_minor,
    note: row.note,
    date: row.date,
    createdAt: row.created_at,
  };
}

export function listGoals(userId: string): Goal[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT g.id, g.name, g.target_minor, g.target_date, g.icon, g.color, g.created_at,
              COALESCE((SELECT SUM(e.amount_minor) FROM goal_entries e WHERE e.goal_id = g.id), 0) AS saved_minor
       FROM goals g WHERE g.user_id = ? ORDER BY g.created_at DESC`,
    )
    .all(userId) as GoalRow[];

  const entries = db
    .prepare(
      `SELECT e.id, e.goal_id, e.amount_minor, e.note, e.date, e.created_at
       FROM goal_entries e JOIN goals g ON g.id = e.goal_id
       WHERE g.user_id = ? ORDER BY e.date DESC, e.created_at DESC, e.id DESC`,
    )
    .all(userId) as GoalEntryRow[];

  const byGoal = new Map<string, GoalEntry[]>();
  for (const row of entries) {
    const list = byGoal.get(row.goal_id) ?? [];
    list.push(mapGoalEntry(row));
    byGoal.set(row.goal_id, list);
  }

  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      targetMinor: row.target_minor,
      targetDate: row.target_date,
      icon: row.icon,
      color: row.color,
      createdAt: row.created_at,
      savedMinor: row.saved_minor,
      pct: progressPct(row.saved_minor, row.target_minor),
      completed: row.saved_minor >= row.target_minor,
      entries: byGoal.get(row.id) ?? [],
    }))
    .sort((a, b) => Number(a.completed) - Number(b.completed));
}

export function getGoal(userId: string, goalId: string): Goal | null {
  return listGoals(userId).find((g) => g.id === goalId) ?? null;
}

export interface GoalInput {
  name: string;
  targetMinor: number;
  targetDate: string | null;
  icon: string;
  color: string;
}

export type GoalResult = { ok: true; goal: Goal } | { ok: false; error: string };

function validateGoalInput(input: GoalInput): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 50) return "Goal name should be between 2 and 50 characters.";
  if (!Number.isInteger(input.targetMinor) || input.targetMinor <= 0) return "Enter a valid target amount.";
  if (input.targetMinor > 1_000_000_000_000) return "Target amount is too large.";
  if (!GOAL_ICON_SET.has(input.icon)) return "Choose a valid goal icon.";
  if (!GOAL_COLOR_KEYS.has(input.color)) return "Choose a valid goal colour.";
  return null;
}

export function createGoal(userId: string, input: GoalInput): GoalResult {
  const invalid = validateGoalInput(input);
  if (invalid) return { ok: false, error: invalid };
  const id = newId();
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO goals (id, user_id, name, target_minor, target_date, icon, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, input.name.trim(), input.targetMinor, input.targetDate, input.icon, input.color, now, now);
  return { ok: true, goal: getGoal(userId, id)! };
}

export function updateGoal(userId: string, goalId: string, input: GoalInput): GoalResult {
  const invalid = validateGoalInput(input);
  if (invalid) return { ok: false, error: invalid };
  const db = getDb();
  const existing = db.prepare("SELECT id FROM goals WHERE id = ? AND user_id = ?").get(goalId, userId);
  if (!existing) return { ok: false, error: "Goal not found." };
  db.prepare(
    "UPDATE goals SET name = ?, target_minor = ?, target_date = ?, icon = ?, color = ?, updated_at = ? WHERE id = ? AND user_id = ?",
  ).run(input.name.trim(), input.targetMinor, input.targetDate, input.icon, input.color, nowIso(), goalId, userId);
  return { ok: true, goal: getGoal(userId, goalId)! };
}

export function deleteGoal(userId: string, goalId: string): boolean {
  const result = getDb().prepare("DELETE FROM goals WHERE id = ? AND user_id = ?").run(goalId, userId);
  return result.changes > 0;
}

export interface GoalEntryInput {
  /** Positive = contribution, negative = withdrawal */
  amountMinor: number;
  note: string;
  date: string;
}

export function addGoalEntry(userId: string, goalId: string, input: GoalEntryInput): GoalResult {
  const db = getDb();
  const goal = db
    .prepare("SELECT id, target_minor FROM goals WHERE id = ? AND user_id = ?")
    .get(goalId, userId) as { id: string; target_minor: number } | undefined;
  if (!goal) return { ok: false, error: "Goal not found." };
  if (input.amountMinor === 0 || !Number.isInteger(input.amountMinor)) {
    return { ok: false, error: "Enter a valid amount." };
  }

  const savedRow = db
    .prepare("SELECT COALESCE(SUM(amount_minor), 0) AS saved FROM goal_entries WHERE goal_id = ?")
    .get(goalId) as { saved: number };
  if (input.amountMinor < 0 && savedRow.saved + input.amountMinor < 0) {
    return { ok: false, error: "You can't withdraw more than this goal has saved." };
  }

  db.prepare(
    "INSERT INTO goal_entries (id, goal_id, user_id, amount_minor, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(newId(), goalId, userId, input.amountMinor, input.note.trim().slice(0, 120), input.date, nowIso());
  db.prepare("UPDATE goals SET updated_at = ? WHERE id = ?").run(nowIso(), goalId);
  return { ok: true, goal: getGoal(userId, goalId)! };
}

export function deleteGoalEntry(userId: string, goalId: string, entryId: string): GoalResult {
  const db = getDb();
  const entry = db
    .prepare(
      `SELECT e.id FROM goal_entries e JOIN goals g ON g.id = e.goal_id
       WHERE e.id = ? AND e.goal_id = ? AND g.user_id = ?`,
    )
    .get(entryId, goalId, userId);
  if (!entry) return { ok: false, error: "Entry not found." };
  db.prepare("DELETE FROM goal_entries WHERE id = ?").run(entryId);
  return { ok: true, goal: getGoal(userId, goalId)! };
}

/* --------------------------------- analytics -------------------------------- */

export function getAnalytics(
  userId: string,
  currency: string,
  months: 6 | 12 = 6,
  now: Date = new Date(),
): AnalyticsData {
  const db = getDb();
  const endMonth = monthKeyFromDate(now);
  const monthKeys = lastNMonths(months, endMonth);
  const series = getMonthlySeries(userId, monthKeys);

  const currentPoint = series[series.length - 1];
  const previousPoint = series[series.length - 2] ?? { month: "", incomeMinor: 0, expenseMinor: 0, netMinor: 0 };

  const countRows = db
    .prepare(
      `SELECT substr(date, 1, 7) AS month, type, COUNT(*) AS count
       FROM transactions WHERE user_id = ? AND date >= ? AND date <= ?
       GROUP BY substr(date, 1, 7), type`,
    )
    .all(userId, monthRange(monthKeys[0]).from, monthRange(endMonth).to) as {
    month: string;
    type: TxType;
    count: number;
  }[];

  const countFor = (month: string, type: TxType): number =>
    countRows.find((r) => r.month === month && r.type === type)?.count ?? 0;

  const currentMonthRange = monthRange(endMonth);
  const prevMonthRange = monthRange(previousPoint.month || addMonthsToKey(endMonth, -1));
  const curBreakdown = getCategoryBreakdown(userId, currentMonthRange.from, currentMonthRange.to, "expense");
  const prevBreakdown = getCategoryBreakdown(userId, prevMonthRange.from, prevMonthRange.to, "expense");
  const prevMap = new Map(prevBreakdown.map((c) => [c.categoryId, c]));

  const union = new Map<string, { categoryId: string; name: string; icon: string; cur: CategoryBreakdownItem | null; prev: number }>();
  for (const c of curBreakdown) union.set(c.categoryId, { categoryId: c.categoryId, name: c.name, icon: c.icon, cur: c, prev: prevMap.get(c.categoryId)?.totalMinor ?? 0 });
  for (const c of prevBreakdown) {
    if (!union.has(c.categoryId)) union.set(c.categoryId, { categoryId: c.categoryId, name: c.name, icon: c.icon, cur: null, prev: c.totalMinor });
  }

  const categories: AnalyticsCategoryRow[] = [...union.values()]
    .map((u) => ({
      categoryId: u.categoryId,
      name: u.name,
      icon: u.icon,
      totalMinor: u.cur?.totalMinor ?? 0,
      count: u.cur?.count ?? 0,
      pct: u.cur?.pct ?? 0,
      prevMinor: u.prev,
      changeMinor: (u.cur?.totalMinor ?? 0) - u.prev,
    }))
    .sort((a, b) => b.totalMinor - a.totalMinor || b.prevMinor - a.prevMinor);

  const top = categories.find((c) => c.totalMinor > 0) ?? null;
  const highestCategory = top
    ? { name: top.name, icon: top.icon, totalMinor: top.totalMinor, pct: top.pct }
    : null;

  const daysInMonth = daysInMonthKey(endMonth);
  const dayOfMonth = Math.min(now.getDate(), daysInMonth);
  const daysLeftInMonth = Math.max(0, daysInMonth - dayOfMonth);

  const current = {
    month: endMonth,
    incomeMinor: currentPoint.incomeMinor,
    expenseMinor: currentPoint.expenseMinor,
    netMinor: currentPoint.netMinor,
    savingsRate: savingsRate(currentPoint.incomeMinor, currentPoint.expenseMinor),
    txCount: countFor(endMonth, "income") + countFor(endMonth, "expense"),
    expenseCount: countFor(endMonth, "expense"),
    incomeCount: countFor(endMonth, "income"),
  };
  const previous = {
    month: previousPoint.month,
    incomeMinor: previousPoint.incomeMinor,
    expenseMinor: previousPoint.expenseMinor,
    netMinor: previousPoint.netMinor,
    savingsRate: savingsRate(previousPoint.incomeMinor, previousPoint.expenseMinor),
    expenseCount: countFor(previousPoint.month, "expense"),
  };
  const previousExpenseCount = previous.expenseCount;

  const avgDailyExpenseMinor =
    current.expenseCount > 0 ? Math.round(currentPoint.expenseMinor / dayOfMonth) : null;

  const budget = getBudgetView(userId, endMonth);
  const fmt = (minor: number) => formatMoney(minor, currency);

  const insights = buildInsights({
    current: {
      incomeMinor: current.incomeMinor,
      expenseMinor: current.expenseMinor,
      netMinor: current.netMinor,
      incomeCount: current.incomeCount,
      expenseCount: current.expenseCount,
      txCount: current.txCount,
    },
    previous: {
      incomeMinor: previous.incomeMinor,
      expenseMinor: previous.expenseMinor,
      netMinor: previous.netMinor,
      expenseCount: previousExpenseCount,
    },
    categories,
    highest: highestCategory,
    budget:
      budget.exists && budget.overallLimitMinor > 0
        ? { limitMinor: budget.overallLimitMinor, spentMinor: budget.spentMinor, pct: budget.pct }
        : null,
    daysLeftInMonth,
    formatMoney: fmt,
  });

  return {
    months,
    endMonth,
    series,
    current,
    previous,
    highestCategory,
    avgDailyExpenseMinor,
    monthProgressDays: dayOfMonth,
    daysInMonth,
    categories,
    insights,
    hasEnoughForInsights: insights.length > 0,
  };
}

/* --------------------------------- dashboard ------------------------------- */

export interface DashboardSavings {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  targetMinor: number;
  pct: number | null;
}

export interface DashboardData {
  from: string;
  to: string;
  summary: Totals;
  balance: { incomeMinor: number; expenseMinor: number; netMinor: number };
  series: MonthPoint[];
  breakdown: CategoryBreakdownItem[];
  recent: TransactionItem[];
  currentMonth: string;
  budget: BudgetView;
  alert: BudgetAlertState | null;
  savings: DashboardSavings;
  challenges: ChallengeSummary[];
  openChallengeCount: number;
}

export function getDashboardData(user: User, from: string, to: string, now: Date = new Date()): DashboardData {
  const currentMonth = monthKeyFromDate(now);
  const currentRange = monthRange(currentMonth);
  const seriesMonths = lastNMonths(6, monthKeyOf(to));

  const summary = getTotals(user.id, from, to);
  const balance = getTotals(user.id);
  const series = getMonthlySeries(user.id, seriesMonths);
  const breakdown = getCategoryBreakdown(user.id, from, to, "expense");
  const recent = getRecentTransactions(user.id, 6);
  const budget = getBudgetView(user.id, currentMonth);
  const alert = getBudgetAlert(user, budget, now);
  const monthTotals = getTotals(user.id, currentRange.from, currentRange.to);
  const allChallenges = listChallenges(user.id);
  const openChallenges = allChallenges.filter((c) => c.status !== "completed");

  return {
    from,
    to,
    summary,
    balance: {
      incomeMinor: balance.incomeMinor,
      expenseMinor: balance.expenseMinor,
      netMinor: balance.netMinor,
    },
    series,
    breakdown,
    recent,
    currentMonth,
    budget,
    alert,
    savings: {
      incomeMinor: monthTotals.incomeMinor,
      expenseMinor: monthTotals.expenseMinor,
      netMinor: monthTotals.netMinor,
      targetMinor: budget.savingsTargetMinor,
      pct: budget.savingsTargetMinor > 0 ? progressPct(monthTotals.netMinor, budget.savingsTargetMinor) : null,
    },
    challenges: openChallenges.slice(0, 3),
    openChallengeCount: openChallenges.length,
  };
}

export interface ChallengeHistoryItem {
  id: string;
  challengeId: string;
  challengeName: string;
  theme: string;
  action: string;
  amountMinor: number;
  tilePosition: number | null;
  when: string;
  at: string;
}

/** Most recent milestone events across all of a user's savings challenges. */
export function getChallengeHistory(userId: string, limit = 12): ChallengeHistoryItem[] {
  const rows = getDb()
    .prepare(
      `SELECT e.id, e.challenge_id, ch.name AS challenge_name, ch.theme, e.action,
              e.amount_minor, e.tile_position, e.created_at
       FROM challenge_events e
       JOIN challenges ch ON ch.id = e.challenge_id
       WHERE ch.user_id = ?
       ORDER BY e.created_at DESC, e.rowid DESC
       LIMIT ?`,
    )
    .all(userId, Math.min(Math.max(limit, 1), 50)) as {
    id: string;
    challenge_id: string;
    challenge_name: string;
    theme: string;
    action: string;
    amount_minor: number;
    tile_position: number | null;
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    challengeId: r.challenge_id,
    challengeName: r.challenge_name,
    theme: r.theme,
    action: r.action,
    amountMinor: r.amount_minor,
    tilePosition: r.tile_position,
    when: formatTimestamp(r.created_at),
    at: r.created_at,
  }));
}

/** Total marked as saved across every savings challenge. */
export function getSavingsSummary(userId: string): {
  totalSavedMinor: number;
  tilesSaved: number;
  tilesTotal: number;
  activeCount: number;
  completedCount: number;
} {
  const row = getDb()
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN t.amount_minor ELSE 0 END), 0) AS saved,
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS tiles_saved,
         COUNT(t.id) AS tiles_total
       FROM challenge_tiles t JOIN challenges ch ON ch.id = t.challenge_id
       WHERE ch.user_id = ?`,
    )
    .get(userId) as { saved: number; tiles_saved: number; tiles_total: number };
  const statusRows = getDb()
    .prepare("SELECT status, COUNT(*) AS count FROM challenges WHERE user_id = ? GROUP BY status")
    .all(userId) as { status: string; count: number }[];
  const active = statusRows.find((r) => r.status === "active")?.count ?? 0;
  const paused = statusRows.find((r) => r.status === "paused")?.count ?? 0;
  const completed = statusRows.find((r) => r.status === "completed")?.count ?? 0;
  return {
    totalSavedMinor: row.saved,
    tilesSaved: row.tiles_saved,
    tilesTotal: row.tiles_total,
    activeCount: active + paused,
    completedCount: completed,
  };
}
