import pg from "pg";

const { Pool, types } = pg;

// Postgres returns BIGINT (including COUNT results) and NUMERIC (including SUM of BIGINT)
// as strings by default. Every number in Fundora is a safe integer (minor units, counts),
// so parse both as numbers.
types.setTypeParser(types.builtins.INT8, (value) => Number(value));
types.setTypeParser(types.builtins.NUMERIC, (value) => Number(value));

export type SqlParam = string | number | boolean | null;

interface QueryResultRow {
  [column: string]: unknown;
}

/** Query function bound to either the pool or an open transaction client. */
export type QueryFn = <T extends object = QueryResultRow>(
  text: string,
  params?: SqlParam[],
) => Promise<T[]>;

interface DbGlobals {
  __fundoraPool?: pg.Pool;
  __fundoraSchema?: Promise<void>;
}

const globalForDb = globalThis as unknown as DbGlobals;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    google_sub TEXT,
    currency TEXT NOT NULL DEFAULT 'INR',
    theme TEXT NOT NULL DEFAULT 'system',
    notify_50 INTEGER NOT NULL DEFAULT 0,
    notify_80 INTEGER NOT NULL DEFAULT 1,
    notify_100 INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('income','expense')),
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'ellipsis',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, type, name)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id)`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('income','expense')),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    date TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'other',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date)`,
  `CREATE INDEX IF NOT EXISTS idx_tx_user_cat ON transactions(user_id, category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tx_user_type ON transactions(user_id, type)`,
  `CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    overall_limit_minor BIGINT NOT NULL DEFAULT 0,
    savings_target_minor BIGINT NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, month)
  )`,
  `CREATE TABLE IF NOT EXISTS budget_categories (
    id TEXT PRIMARY KEY,
    budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    limit_minor BIGINT NOT NULL CHECK (limit_minor > 0),
    UNIQUE(budget_id, category_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_budget_cats_budget ON budget_categories(budget_id)`,
  `CREATE TABLE IF NOT EXISTS challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    template TEXT NOT NULL DEFAULT 'custom',
    target_minor BIGINT NOT NULL CHECK (target_minor > 0),
    theme TEXT NOT NULL DEFAULT 'golden_classic',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed')),
    created_at TEXT NOT NULL,
    completed_at TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_challenges_user ON challenges(user_id)`,
  `CREATE TABLE IF NOT EXISTS challenge_tiles (
    id TEXT PRIMARY KEY,
    challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    saved_at TEXT,
    UNIQUE(challenge_id, position)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tiles_challenge ON challenge_tiles(challenge_id)`,
  `CREATE TABLE IF NOT EXISTS challenge_events (
    id TEXT PRIMARY KEY,
    challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    amount_minor BIGINT NOT NULL DEFAULT 0,
    tile_position INTEGER,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_challenge ON challenge_events(challenge_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_minor BIGINT NOT NULL CHECK (target_minor > 0),
    target_date TEXT,
    icon TEXT NOT NULL DEFAULT 'target',
    color TEXT NOT NULL DEFAULT 'emerald',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id)`,
  `CREATE TABLE IF NOT EXISTS goal_entries (
    id TEXT PRIMARY KEY,
    goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount_minor BIGINT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_goal_entries_goal ON goal_entries(goal_id, date)`,
  `CREATE INDEX IF NOT EXISTS idx_goal_entries_user ON goal_entries(user_id)`,
];

function connectionString(): string {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Neon Postgres connection string to the environment.",
    );
  }
  return url;
}

export function getPool(): pg.Pool {
  if (!globalForDb.__fundoraPool) {
    globalForDb.__fundoraPool = new Pool({
      connectionString: connectionString(),
      max: Number(process.env.PG_POOL_MAX) || 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    });
  }
  return globalForDb.__fundoraPool;
}

async function createSchema(): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    for (const statement of SCHEMA_STATEMENTS) {
      await client.query(statement);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Create tables on first use in this process; safe to call repeatedly. */
export function ensureSchema(): Promise<void> {
  if (!globalForDb.__fundoraSchema) {
    globalForDb.__fundoraSchema = createSchema().catch((error) => {
      globalForDb.__fundoraSchema = undefined;
      throw error;
    });
  }
  return globalForDb.__fundoraSchema;
}

const poolQuery: QueryFn = async (text, params = []) => {
  await ensureSchema();
  const result = await getPool().query(text, params);
  return result.rows as never;
};

/** Run a parameterised SQL query ($1, $2, …) and return rows. */
export const query: QueryFn = (text, params) => poolQuery(text, params);

/** Like `query`, but returns the first row or null. */
export async function queryOne<T extends object = QueryResultRow>(
  text: string,
  params: SqlParam[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** Run a statement and return the number of affected rows. */
export async function execute(
  text: string,
  params: SqlParam[] = [],
): Promise<number> {
  await ensureSchema();
  const result = await getPool().query(text, params);
  return result.rowCount ?? 0;
}

/** Run `fn` inside a transaction, rolling back if it throws. */
export async function withTransaction<T>(fn: (q: QueryFn) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const q: QueryFn = async (text, params = []) => {
      const result = await client.query(text, params);
      return result.rows as never;
    };
    const result = await fn(q);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
