import {
  execute,
  newId,
  nowIso,
  query,
  queryOne,
  withTransaction,
  type QueryFn,
  type SqlParam,
} from "./db";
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
  buildRandomTiles,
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

export async function getCategories(userId: string): Promise<Category[]> {
  const rows = await query<CategoryRow>(
    `SELECT id, type, name, icon, sort_order FROM categories
     WHERE user_id = $1
     ORDER BY CASE type WHEN 'income' THEN 0 ELSE 1 END, sort_order, name`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    icon: r.icon,
    sortOrder: r.sort_order,
  }));
}

export async function getCategory(userId: string, id: string): Promise<Category | null> {
  const row = await queryOne<CategoryRow>(
    "SELECT id, type, name, icon, sort_order FROM categories WHERE id = $1 AND user_id = $2",
    [id, userId],
  );
  if (!row) return null;
  return { id: row.id, type: row.type, name: row.name, icon: row.icon, sortOrder: row.sort_order };
}

export async function getCategoryUsageCount(userId: string, categoryId: string): Promise<number> {
  const row = await queryOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM transactions WHERE user_id = $1 AND category_id = $2",
    [userId, categoryId],
  );
  return row?.count ?? 0;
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

export async function listTransactions(userId: string, filter: TxFilter = {}): Promise<TxPage> {
  const where: string[] = ["t.user_id = $1"];
  const params: SqlParam[] = [userId];

  if (filter.type === "income" || filter.type === "expense") {
    params.push(filter.type);
    where.push(`t.type = $${params.length}`);
  }
  if (filter.categoryId) {
    params.push(filter.categoryId);
    where.push(`t.category_id = $${params.length}`);
  }
  if (filter.from) {
    params.push(filter.from);
    where.push(`t.date >= $${params.length}`);
  }
  if (filter.to) {
    params.push(filter.to);
    where.push(`t.date <= $${params.length}`);
  }
  if (filter.q && filter.q.trim()) {
    params.push(`%${escapeLike(filter.q.trim().slice(0, 80))}%`);
    const likeParam = `$${params.length}`;
    where.push(`(t.note ILIKE ${likeParam} OR c.name ILIKE ${likeParam})`);
  }

  const clause = where.join(" AND ");
  const pageSize = Math.min(Math.max(filter.pageSize ?? 20, 1), 100);

  const countRow = await queryOne<{ total: number }>(
    `SELECT COUNT(*) AS total FROM transactions t JOIN categories c ON c.id = t.category_id WHERE ${clause}`,
    params,
  );
  const total = countRow?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(filter.page ?? 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  const order = filter.sort === "oldest" ? "ASC" : "DESC";
  const [rows, totalsRow] = await Promise.all([
    query<TxRow>(
      `SELECT t.id, t.type, t.amount_minor, t.category_id, t.date, t.payment_method, t.note,
              t.created_at, c.name AS category_name, c.icon AS category_icon
       FROM transactions t JOIN categories c ON c.id = t.category_id
       WHERE ${clause}
       ORDER BY t.date ${order}, t.created_at ${order}, t.id ${order}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, offset],
    ),
    queryOne<{ income: number; expense: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor ELSE 0 END), 0) AS expense
       FROM transactions t JOIN categories c ON c.id = t.category_id WHERE ${clause}`,
      params,
    ),
  ]);

  return {
    items: rows.map(mapTx),
    total,
    page,
    pageSize,
    totalPages,
    totals: { incomeMinor: totalsRow?.income ?? 0, expenseMinor: totalsRow?.expense ?? 0 },
  };
}

export async function getRecentTransactions(
  userId: string,
  limit = 6,
): Promise<TransactionItem[]> {
  return (await listTransactions(userId, { pageSize: limit })).items;
}

/** Totals for one user across all time or an inclusive date range. */
export async function getTotals(userId: string, from?: string, to?: string): Promise<Totals> {
  const where = ["user_id = $1"];
  const params: SqlParam[] = [userId];
  if (from) {
    params.push(from);
    where.push(`date >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    where.push(`date <= $${params.length}`);
  }
  const row = await queryOne<{
    income_minor: number;
    expense_minor: number;
    income_count: number;
    expense_count: number;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense_minor,
       COALESCE(SUM(CASE WHEN type = 'income' THEN 1 ELSE 0 END), 0) AS income_count,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN 1 ELSE 0 END), 0) AS expense_count
     FROM transactions WHERE ${where.join(" AND ")}`,
    params,
  );
  const incomeMinor = row?.income_minor ?? 0;
  const expenseMinor = row?.expense_minor ?? 0;
  const incomeCount = row?.income_count ?? 0;
  const expenseCount = row?.expense_count ?? 0;
  return {
    incomeMinor,
    expenseMinor,
    netMinor: incomeMinor - expenseMinor,
    incomeCount,
    expenseCount,
    txCount: incomeCount + expenseCount,
  };
}

export async function getMonthlySeries(userId: string, months: string[]): Promise<MonthPoint[]> {
  if (months.length === 0) return [];
  const first = months[0];
  const last = months[months.length - 1];
  const from = monthRange(first).from;
  const to = monthRange(last).to;
  const rows = await query<{ month: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 7) AS month,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense
     FROM transactions
     WHERE user_id = $1 AND date >= $2 AND date <= $3
     GROUP BY substr(date, 1, 7)`,
    [userId, from, to],
  );

  const map = new Map(rows.map((r) => [r.month, r]));
  return months.map((month) => {
    const row = map.get(month);
    const incomeMinor = row?.income ?? 0;
    const expenseMinor = row?.expense ?? 0;
    return { month, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
  });
}

export async function getCategoryBreakdown(
  userId: string,
  from: string,
  to: string,
  type: TxType = "expense",
): Promise<CategoryBreakdownItem[]> {
  const rows = await query<{
    category_id: string;
    name: string;
    icon: string;
    total: number;
    count: number;
  }>(
    `SELECT c.id AS category_id, c.name, c.icon,
            SUM(t.amount_minor) AS total, COUNT(*) AS count
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.user_id = $1 AND t.type = $2 AND t.date >= $3 AND t.date <= $4
     GROUP BY c.id, c.name, c.icon
     ORDER BY total DESC, c.name ASC`,
    [userId, type, from, to],
  );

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

export async function getBudgetView(userId: string, month: string): Promise<BudgetView> {
  const range = monthRange(month);
  const spentRow = await queryOne<{ spent: number }>(
    "SELECT COALESCE(SUM(amount_minor), 0) AS spent FROM transactions WHERE user_id = $1 AND type = 'expense' AND date >= $2 AND date <= $3",
    [userId, range.from, range.to],
  );
  const spentMinor = spentRow?.spent ?? 0;

  const budget = await queryOne<BudgetRow>(
    "SELECT id, month, overall_limit_minor, savings_target_minor FROM budgets WHERE user_id = $1 AND month = $2",
    [userId, month],
  );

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

  const catRows = await query<{
    category_id: string;
    name: string;
    icon: string;
    limit_minor: number;
    sort_order: number;
    spent_minor: number;
  }>(
    `SELECT bc.category_id, c.name, c.icon, bc.limit_minor, c.sort_order,
            COALESCE((
              SELECT SUM(t.amount_minor) FROM transactions t
              WHERE t.user_id = $1 AND t.type = 'expense' AND t.category_id = bc.category_id
                AND t.date >= $2 AND t.date <= $3
            ), 0) AS spent_minor
     FROM budget_categories bc JOIN categories c ON c.id = bc.category_id
     WHERE bc.budget_id = $4
     ORDER BY c.sort_order ASC, c.name ASC`,
    [userId, range.from, range.to, budget.id],
  );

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

export async function saveBudget(
  userId: string,
  input: BudgetSaveInput,
): Promise<BudgetSaveResult> {
  // Verify every category belongs to this user and is an expense category.
  const ownedRows = await query<{ id: string }>(
    "SELECT id FROM categories WHERE user_id = $1 AND type = 'expense'",
    [userId],
  );
  const owned = new Set(ownedRows.map((r) => r.id));
  for (const item of input.categories) {
    if (!owned.has(item.categoryId)) {
      return { ok: false, error: "One of the selected categories is not available." };
    }
  }

  const cleanCats = input.categories.filter((c) => c.limitMinor > 0);
  const now = nowIso();

  await withTransaction(async (q) => {
    const existing = (
      await q<{ id: string }>("SELECT id FROM budgets WHERE user_id = $1 AND month = $2", [
        userId,
        input.month,
      ])
    )[0];

    const isEmpty =
      input.overallLimitMinor <= 0 && input.savingsTargetMinor <= 0 && cleanCats.length === 0;

    if (isEmpty) {
      if (existing) await q("DELETE FROM budgets WHERE id = $1", [existing.id]);
      return;
    }

    let budgetId: string;
    if (existing) {
      budgetId = existing.id;
      await q(
        "UPDATE budgets SET overall_limit_minor = $1, savings_target_minor = $2, updated_at = $3 WHERE id = $4",
        [input.overallLimitMinor, input.savingsTargetMinor, now, budgetId],
      );
    } else {
      budgetId = newId();
      await q(
        `INSERT INTO budgets (id, user_id, month, overall_limit_minor, savings_target_minor, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [budgetId, userId, input.month, input.overallLimitMinor, input.savingsTargetMinor, now, now],
      );
    }

    await q("DELETE FROM budget_categories WHERE budget_id = $1", [budgetId]);
    for (const cat of cleanCats) {
      await q(
        "INSERT INTO budget_categories (id, budget_id, category_id, limit_minor) VALUES ($1, $2, $3, $4)",
        [newId(), budgetId, cat.categoryId, cat.limitMinor],
      );
    }
  });

  return { ok: true, budget: await getBudgetView(userId, input.month) };
}

/** Copy the previous month's budget (limits + savings target) into `month`. */
export async function copyBudgetFromPrevious(
  userId: string,
  month: string,
): Promise<BudgetSaveResult> {
  const prevMonth = addMonthsToKey(month, -1);
  const prev = await queryOne<BudgetRow>(
    "SELECT id, overall_limit_minor, savings_target_minor FROM budgets WHERE user_id = $1 AND month = $2",
    [userId, prevMonth],
  );
  if (!prev) return { ok: false, error: "There is no budget from the previous month to copy." };

  const cats = await query<{ category_id: string; limit_minor: number }>(
    "SELECT category_id, limit_minor FROM budget_categories WHERE budget_id = $1",
    [prev.id],
  );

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

export async function listChallenges(userId: string): Promise<ChallengeSummary[]> {
  const rows = await query<ChallengeRow>(
    `${CHALLENGE_SELECT}
     WHERE ch.user_id = $1
     GROUP BY ch.id
     ORDER BY CASE ch.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
              COALESCE(ch.completed_at, ch.updated_at) DESC`,
    [userId],
  );
  return rows.map(mapChallengeSummary);
}

export async function getChallengeDetail(
  userId: string,
  challengeId: string,
): Promise<ChallengeDetail | null> {
  const row = await queryOne<ChallengeRow>(
    `${CHALLENGE_SELECT} WHERE ch.user_id = $1 AND ch.id = $2 GROUP BY ch.id`,
    [userId, challengeId],
  );
  if (!row) return null;

  const [tiles, events] = await Promise.all([
    query<{ id: string; position: number; amount_minor: number; saved_at: string | null }>(
      "SELECT id, position, amount_minor, saved_at FROM challenge_tiles WHERE challenge_id = $1 ORDER BY position ASC",
      [challengeId],
    ),
    query<{
      id: string;
      action: string;
      amount_minor: number;
      tile_position: number | null;
      created_at: string;
    }>(
      "SELECT id, action, amount_minor, tile_position, created_at FROM challenge_events WHERE challenge_id = $1 ORDER BY created_at DESC, id DESC LIMIT 60",
      [challengeId],
    ),
  ]);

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

async function addChallengeEvent(
  q: QueryFn,
  challengeId: string,
  action: string,
  amountMinor = 0,
  tilePosition: number | null = null,
): Promise<void> {
  await q(
    "INSERT INTO challenge_events (id, challenge_id, action, amount_minor, tile_position, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
    [newId(), challengeId, action, amountMinor, tilePosition, nowIso()],
  );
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

export async function createChallenge(
  userId: string,
  input: CreateChallengeInput,
): Promise<ChallengeCreateResult> {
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
    tileAmounts = buildRandomTiles(target, count);
    defaultTheme = "golden_classic";
  } else {
    const def = CHALLENGE_TEMPLATES.find((t) => t.key === input.template);
    if (!def) return { ok: false, error: "That challenge template is not available." };
    templateKey = def.key;
    tileAmounts = buildRandomTiles(def.targetMinor, def.tileAmountsMinor.length);
    defaultTheme = def.defaultTheme;
  }

  const targetMinor = tileAmounts.reduce((sum, n) => sum + n, 0);
  const theme = isChallengeTheme(input.theme) ? input.theme : defaultTheme;
  const rawName = (input.name ?? "").trim().slice(0, 60);
  const name = rawName || `${formatMoney(targetMinor, input.currency)} Savings Challenge`;
  const now = nowIso();
  const challengeId = newId();

  const activeRow = await queryOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM challenges WHERE user_id = $1 AND status != 'completed'",
    [userId],
  );
  if ((activeRow?.count ?? 0) >= 30) {
    return { ok: false, error: "You already have 30 open challenges. Complete or delete one first." };
  }

  await withTransaction(async (q) => {
    await q(
      `INSERT INTO challenges (id, user_id, name, template, target_minor, theme, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8)`,
      [challengeId, userId, name, templateKey, targetMinor, theme, now, now],
    );
    for (let index = 0; index < tileAmounts.length; index++) {
      await q(
        "INSERT INTO challenge_tiles (id, challenge_id, position, amount_minor) VALUES ($1, $2, $3, $4)",
        [newId(), challengeId, index + 1, tileAmounts[index]],
      );
    }
    await addChallengeEvent(q, challengeId, "created");
  });

  return { ok: true, id: challengeId };
}

export type ChallengeActionResult =
  | { ok: true; detail: ChallengeDetail }
  | { ok: false; status: number; error: string };

export async function setChallengeTile(
  userId: string,
  challengeId: string,
  tileId: string,
  saved: boolean,
): Promise<ChallengeActionResult> {
  const now = nowIso();

  const outcome = await withTransaction(
    async (
      q,
    ): Promise<{ ok: true } | { ok: false; status: number; error: string }> => {
      const challenge = (
        await q<{ id: string; status: string }>(
          "SELECT id, status FROM challenges WHERE id = $1 AND user_id = $2",
          [challengeId, userId],
        )
      )[0];
      if (!challenge) return { ok: false, status: 404, error: "Challenge not found." };
      if (challenge.status === "paused") {
        return { ok: false, status: 409, error: "This challenge is paused. Resume it to keep saving." };
      }

      const tile = (
        await q<{ id: string; position: number; amount_minor: number; saved_at: string | null }>(
          "SELECT id, position, amount_minor, saved_at FROM challenge_tiles WHERE id = $1 AND challenge_id = $2",
          [tileId, challengeId],
        )
      )[0];
      if (!tile) return { ok: false, status: 404, error: "Tile not found." };

      if (saved && tile.saved_at === null) {
        await q("UPDATE challenge_tiles SET saved_at = $1 WHERE id = $2", [now, tile.id]);
        await addChallengeEvent(q, challengeId, "saved", tile.amount_minor, tile.position);

        const remaining = (
          await q<{ count: number }>(
            "SELECT COUNT(*) AS count FROM challenge_tiles WHERE challenge_id = $1 AND saved_at IS NULL",
            [challengeId],
          )
        )[0];

        if (remaining.count === 0) {
          await q(
            "UPDATE challenges SET status = 'completed', completed_at = $1, updated_at = $2 WHERE id = $3",
            [now, now, challengeId],
          );
          await addChallengeEvent(q, challengeId, "completed");
        } else {
          await q("UPDATE challenges SET updated_at = $1 WHERE id = $2", [now, challengeId]);
        }
      } else if (!saved && tile.saved_at !== null) {
        await q("UPDATE challenge_tiles SET saved_at = NULL WHERE id = $1", [tile.id]);
        await addChallengeEvent(q, challengeId, "unsaved", tile.amount_minor, tile.position);
        if (challenge.status === "completed") {
          // Reopen a completed challenge when a tile is unmarked.
          await q(
            "UPDATE challenges SET status = 'active', completed_at = NULL, updated_at = $1 WHERE id = $2",
            [now, challengeId],
          );
        } else {
          await q("UPDATE challenges SET updated_at = $1 WHERE id = $2", [now, challengeId]);
        }
      }
      return { ok: true };
    },
  );

  if (!outcome.ok) return outcome;
  const detail = await getChallengeDetail(userId, challengeId);
  return { ok: true, detail: detail! };
}

export async function changeChallengeStatus(
  userId: string,
  challengeId: string,
  action: "pause" | "resume" | "reset" | "delete",
): Promise<ChallengeActionResult | { ok: true; deleted: true }> {
  const now = nowIso();

  const outcome = await withTransaction(
    async (
      q,
    ): Promise<
      | { ok: true }
      | { ok: true; deleted: true }
      | { ok: false; status: number; error: string }
    > => {
      const challenge = (
        await q<{ id: string; status: string }>(
          "SELECT id, status FROM challenges WHERE id = $1 AND user_id = $2",
          [challengeId, userId],
        )
      )[0];
      if (!challenge) return { ok: false, status: 404, error: "Challenge not found." };

      if (action === "delete") {
        await q("DELETE FROM challenges WHERE id = $1", [challengeId]);
        return { ok: true, deleted: true };
      }

      if (action === "pause") {
        if (challenge.status !== "active") {
          return { ok: false, status: 409, error: "Only active challenges can be paused." };
        }
        await q("UPDATE challenges SET status = 'paused', updated_at = $1 WHERE id = $2", [
          now,
          challengeId,
        ]);
        await addChallengeEvent(q, challengeId, "paused");
      } else if (action === "resume") {
        if (challenge.status !== "paused") {
          return { ok: false, status: 409, error: "Only paused challenges can be resumed." };
        }
        await q("UPDATE challenges SET status = 'active', updated_at = $1 WHERE id = $2", [
          now,
          challengeId,
        ]);
        await addChallengeEvent(q, challengeId, "resumed");
      } else {
        await q("UPDATE challenge_tiles SET saved_at = NULL WHERE challenge_id = $1", [challengeId]);
        await q("DELETE FROM challenge_events WHERE challenge_id = $1", [challengeId]);
        await q(
          "UPDATE challenges SET status = 'active', completed_at = NULL, updated_at = $1 WHERE id = $2",
          [now, challengeId],
        );
        await addChallengeEvent(q, challengeId, "reset");
      }
      return { ok: true };
    },
  );

  if (!outcome.ok) return outcome;
  if ("deleted" in outcome) return { ok: true, deleted: true };
  const detail = await getChallengeDetail(userId, challengeId);
  return { ok: true, detail: detail! };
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

export async function listGoals(userId: string): Promise<Goal[]> {
  const [rows, entries] = await Promise.all([
    query<GoalRow>(
      `SELECT g.id, g.name, g.target_minor, g.target_date, g.icon, g.color, g.created_at,
              COALESCE((SELECT SUM(e.amount_minor) FROM goal_entries e WHERE e.goal_id = g.id), 0) AS saved_minor
       FROM goals g WHERE g.user_id = $1 ORDER BY g.created_at DESC`,
      [userId],
    ),
    query<GoalEntryRow>(
      `SELECT e.id, e.goal_id, e.amount_minor, e.note, e.date, e.created_at
       FROM goal_entries e JOIN goals g ON g.id = e.goal_id
       WHERE g.user_id = $1 ORDER BY e.date DESC, e.created_at DESC, e.id DESC`,
      [userId],
    ),
  ]);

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

export async function getGoal(userId: string, goalId: string): Promise<Goal | null> {
  return (await listGoals(userId)).find((g) => g.id === goalId) ?? null;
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

export async function createGoal(userId: string, input: GoalInput): Promise<GoalResult> {
  const invalid = validateGoalInput(input);
  if (invalid) return { ok: false, error: invalid };
  const id = newId();
  const now = nowIso();
  await execute(
    `INSERT INTO goals (id, user_id, name, target_minor, target_date, icon, color, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, userId, input.name.trim(), input.targetMinor, input.targetDate, input.icon, input.color, now, now],
  );
  return { ok: true, goal: (await getGoal(userId, id))! };
}

export async function updateGoal(
  userId: string,
  goalId: string,
  input: GoalInput,
): Promise<GoalResult> {
  const invalid = validateGoalInput(input);
  if (invalid) return { ok: false, error: invalid };
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM goals WHERE id = $1 AND user_id = $2",
    [goalId, userId],
  );
  if (!existing) return { ok: false, error: "Goal not found." };
  await execute(
    "UPDATE goals SET name = $1, target_minor = $2, target_date = $3, icon = $4, color = $5, updated_at = $6 WHERE id = $7 AND user_id = $8",
    [input.name.trim(), input.targetMinor, input.targetDate, input.icon, input.color, nowIso(), goalId, userId],
  );
  return { ok: true, goal: (await getGoal(userId, goalId))! };
}

export async function deleteGoal(userId: string, goalId: string): Promise<boolean> {
  const changes = await execute("DELETE FROM goals WHERE id = $1 AND user_id = $2", [
    goalId,
    userId,
  ]);
  return changes > 0;
}

export interface GoalEntryInput {
  /** Positive = contribution, negative = withdrawal */
  amountMinor: number;
  note: string;
  date: string;
}

export async function addGoalEntry(
  userId: string,
  goalId: string,
  input: GoalEntryInput,
): Promise<GoalResult> {
  const outcome = await withTransaction(
    async (q): Promise<{ ok: true } | { ok: false; error: string }> => {
      const goal = (
        await q<{ id: string; target_minor: number }>(
          "SELECT id, target_minor FROM goals WHERE id = $1 AND user_id = $2 FOR UPDATE",
          [goalId, userId],
        )
      )[0];
      if (!goal) return { ok: false, error: "Goal not found." };
      if (input.amountMinor === 0 || !Number.isInteger(input.amountMinor)) {
        return { ok: false, error: "Enter a valid amount." };
      }

      const savedRow = (
        await q<{ saved: number }>(
          "SELECT COALESCE(SUM(amount_minor), 0) AS saved FROM goal_entries WHERE goal_id = $1",
          [goalId],
        )
      )[0];
      if (input.amountMinor < 0 && savedRow.saved + input.amountMinor < 0) {
        return { ok: false, error: "You can't withdraw more than this goal has saved." };
      }

      await q(
        "INSERT INTO goal_entries (id, goal_id, user_id, amount_minor, note, date, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [newId(), goalId, userId, input.amountMinor, input.note.trim().slice(0, 120), input.date, nowIso()],
      );
      await q("UPDATE goals SET updated_at = $1 WHERE id = $2", [nowIso(), goalId]);
      return { ok: true };
    },
  );

  if (!outcome.ok) return outcome;
  return { ok: true, goal: (await getGoal(userId, goalId))! };
}

export async function deleteGoalEntry(
  userId: string,
  goalId: string,
  entryId: string,
): Promise<GoalResult> {
  const entry = await queryOne<{ id: string }>(
    `SELECT e.id FROM goal_entries e JOIN goals g ON g.id = e.goal_id
     WHERE e.id = $1 AND e.goal_id = $2 AND g.user_id = $3`,
    [entryId, goalId, userId],
  );
  if (!entry) return { ok: false, error: "Entry not found." };
  await execute("DELETE FROM goal_entries WHERE id = $1", [entryId]);
  return { ok: true, goal: (await getGoal(userId, goalId))! };
}

/* --------------------------------- analytics -------------------------------- */

export async function getAnalytics(
  userId: string,
  currency: string,
  months: 6 | 12 = 6,
  now: Date = new Date(),
): Promise<AnalyticsData> {
  const endMonth = monthKeyFromDate(now);
  const monthKeys = lastNMonths(months, endMonth);

  const currentMonthRange = monthRange(endMonth);
  const previousMonthRange = monthRange(addMonthsToKey(endMonth, -1));

  const [series, countRows, curBreakdown, prevBreakdown, budget] = await Promise.all([
    getMonthlySeries(userId, monthKeys),
    query<{ month: string; type: TxType; count: number }>(
      `SELECT substr(date, 1, 7) AS month, type, COUNT(*) AS count
       FROM transactions WHERE user_id = $1 AND date >= $2 AND date <= $3
       GROUP BY substr(date, 1, 7), type`,
      [userId, monthRange(monthKeys[0]).from, monthRange(endMonth).to],
    ),
    getCategoryBreakdown(userId, currentMonthRange.from, currentMonthRange.to, "expense"),
    getCategoryBreakdown(userId, previousMonthRange.from, previousMonthRange.to, "expense"),
    getBudgetView(userId, endMonth),
  ]);

  const currentPoint = series[series.length - 1];
  const previousPoint = series[series.length - 2] ?? { month: "", incomeMinor: 0, expenseMinor: 0, netMinor: 0 };

  const countFor = (month: string, type: TxType): number =>
    countRows.find((r) => r.month === month && r.type === type)?.count ?? 0;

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

export async function getDashboardData(
  user: User,
  from: string,
  to: string,
  now: Date = new Date(),
): Promise<DashboardData> {
  const currentMonth = monthKeyFromDate(now);
  const currentRange = monthRange(currentMonth);
  const seriesMonths = lastNMonths(6, monthKeyOf(to));

  const [summary, balance, series, breakdown, recent, budget, monthTotals, allChallenges] =
    await Promise.all([
      getTotals(user.id, from, to),
      getTotals(user.id),
      getMonthlySeries(user.id, seriesMonths),
      getCategoryBreakdown(user.id, from, to, "expense"),
      getRecentTransactions(user.id, 6),
      getBudgetView(user.id, currentMonth),
      getTotals(user.id, currentRange.from, currentRange.to),
      listChallenges(user.id),
    ]);
  const alert = getBudgetAlert(user, budget, now);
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
export async function getChallengeHistory(
  userId: string,
  limit = 12,
): Promise<ChallengeHistoryItem[]> {
  const rows = await query<{
    id: string;
    challenge_id: string;
    challenge_name: string;
    theme: string;
    action: string;
    amount_minor: number;
    tile_position: number | null;
    created_at: string;
  }>(
    `SELECT e.id, e.challenge_id, ch.name AS challenge_name, ch.theme, e.action,
            e.amount_minor, e.tile_position, e.created_at
     FROM challenge_events e
     JOIN challenges ch ON ch.id = e.challenge_id
     WHERE ch.user_id = $1
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT $2`,
    [userId, Math.min(Math.max(limit, 1), 50)],
  );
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
export async function getSavingsSummary(userId: string): Promise<{
  totalSavedMinor: number;
  tilesSaved: number;
  tilesTotal: number;
  activeCount: number;
  completedCount: number;
}> {
  const [row, statusRows] = await Promise.all([
    queryOne<{ saved: number; tiles_saved: number; tiles_total: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN t.amount_minor ELSE 0 END), 0) AS saved,
         COALESCE(SUM(CASE WHEN t.saved_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS tiles_saved,
         COUNT(t.id) AS tiles_total
       FROM challenge_tiles t JOIN challenges ch ON ch.id = t.challenge_id
       WHERE ch.user_id = $1`,
      [userId],
    ),
    query<{ status: string; count: number }>(
      "SELECT status, COUNT(*) AS count FROM challenges WHERE user_id = $1 GROUP BY status",
      [userId],
    ),
  ]);
  const active = statusRows.find((r) => r.status === "active")?.count ?? 0;
  const paused = statusRows.find((r) => r.status === "paused")?.count ?? 0;
  const completed = statusRows.find((r) => r.status === "completed")?.count ?? 0;
  return {
    totalSavedMinor: row?.saved ?? 0,
    tilesSaved: row?.tiles_saved ?? 0,
    tilesTotal: row?.tiles_total ?? 0,
    activeCount: active + paused,
    completedCount: completed,
  };
}


/* ----------------------------------- admin --------------------------------- */

export interface AdminOverview {
  totalUsers: number;
  demoUsers: number;
  realUsers: number;
  googleUsers: number;
  activeSessions: number;
  totalTransactions: number;
  totalChallenges: number;
  completedChallenges: number;
  totalGoals: number;
  usersLast7Days: number;
  transactionsLast7Days: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  currency: string;
  isDemo: boolean;
  hasGoogle: boolean;
  hasPassword: boolean;
  createdAt: string;
  txCount: number;
  challengeCount: number;
  goalCount: number;
  lastActivity: string | null;
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [users, sessions, tx, challenges, goals, recentUsers, recentTx] = await Promise.all([
    queryOne<{ total: number; demo: number; google: number; real_users: number }>(
      `SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
        COUNT(*) FILTER (WHERE google_sub IS NOT NULL)::int AS google,
        COUNT(*) FILTER (WHERE is_demo = 0)::int AS real_users
      FROM users`,
    ),
    queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM sessions WHERE expires_at > $1`, [Date.now()]),
    queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM transactions`),
    queryOne<{ total: number; completed: number }>(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'completed')::int AS completed FROM challenges`,
    ),
    queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM goals`),
    queryOne<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM users WHERE created_at >= $1`,
      [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()],
    ),
    queryOne<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM transactions WHERE created_at >= $1`,
      [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()],
    ),
  ]);
  return {
    totalUsers: users?.total ?? 0,
    demoUsers: users?.demo ?? 0,
    realUsers: users?.real_users ?? 0,
    googleUsers: users?.google ?? 0,
    activeSessions: sessions?.count ?? 0,
    totalTransactions: tx?.count ?? 0,
    totalChallenges: challenges?.total ?? 0,
    completedChallenges: challenges?.completed ?? 0,
    totalGoals: goals?.count ?? 0,
    usersLast7Days: recentUsers?.count ?? 0,
    transactionsLast7Days: recentTx?.count ?? 0,
  };
}

export interface AdminDailyPoint {
  date: string;
  transactions: number;
  newUsers: number;
}

export async function getAdminDailyActivity(days = 7): Promise<AdminDailyPoint[]> {
  const from = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  const start = from.toISOString().slice(0, 10);
  const [txRows, userRows] = await Promise.all([
    query<{ day: string; count: number }>(
      `SELECT LEFT(created_at, 10) AS day, COUNT(*)::int AS count
       FROM transactions
       WHERE created_at >= $1
       GROUP BY LEFT(created_at, 10)`,
      [start],
    ),
    query<{ day: string; count: number }>(
      `SELECT LEFT(created_at, 10) AS day, COUNT(*)::int AS count
       FROM users
       WHERE created_at >= $1
       GROUP BY LEFT(created_at, 10)`,
      [start],
    ),
  ]);
  const txByDay = new Map(txRows.map((r) => [r.day, r.count]));
  const usersByDay = new Map(userRows.map((r) => [r.day, r.count]));
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(from.getTime() + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return {
      date,
      transactions: txByDay.get(date) ?? 0,
      newUsers: usersByDay.get(date) ?? 0,
    };
  });
}

export async function listAdminUsers(limit = 100, search = ""): Promise<AdminUserRow[]> {
  const q = search.trim().toLowerCase();
  const params: SqlParam[] = [limit];
  let where = "";
  if (q) {
    params.push(`%${escapeLike(q)}%`);
    where = `WHERE u.name ILIKE $${params.length} ESCAPE '\\' OR u.email ILIKE $${params.length} ESCAPE '\\'`;
  }
  const rows = await query<{
    id: string; name: string; email: string; currency: string; is_demo: number; google_sub: string | null;
    password_hash: string; created_at: string; tx_count: number; challenge_count: number; goal_count: number; last_activity: string | null;
  }>(
    `SELECT
      u.id, u.name, u.email, u.currency, u.is_demo, u.google_sub, u.password_hash, u.created_at,
      (SELECT COUNT(*)::int FROM transactions t WHERE t.user_id = u.id) AS tx_count,
      (SELECT COUNT(*)::int FROM challenges c WHERE c.user_id = u.id) AS challenge_count,
      (SELECT COUNT(*)::int FROM goals g WHERE g.user_id = u.id) AS goal_count,
      (SELECT MAX(created_at) FROM (
        SELECT created_at FROM transactions t WHERE t.user_id = u.id
        UNION ALL SELECT created_at FROM challenges c WHERE c.user_id = u.id
        UNION ALL SELECT created_at FROM goals g WHERE g.user_id = u.id
      ) a) AS last_activity
    FROM users u
    ${where}
    ORDER BY u.created_at DESC
    LIMIT $1`,
    params,
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    currency: row.currency,
    isDemo: !!row.is_demo,
    hasGoogle: !!row.google_sub,
    hasPassword: row.password_hash.length > 0,
    createdAt: row.created_at,
    txCount: row.tx_count ?? 0,
    challengeCount: row.challenge_count ?? 0,
    goalCount: row.goal_count ?? 0,
    lastActivity: row.last_activity,
  }));
}
