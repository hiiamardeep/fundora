import { execute, newId, nowIso, query, withTransaction, type QueryFn, type SqlParam } from "./db";
import { createUser, hashPassword } from "./auth";
import { addDays, addMonthsToKey, monthKeyFromDate, monthRange, todayStr } from "./dates";
import { CHALLENGE_TEMPLATES, buildRandomTiles } from "./challenges";
import { saveBudget } from "./queries";
import type { PaymentMethod, TxType } from "./catalog";

/** Small deterministic PRNG so demo data looks organic but repeatable. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round10 = (minor: number) => Math.round(minor / 1000) * 1000;

/** Insert many rows with one round trip (chunked to stay under parameter limits). */
async function bulkInsert(
  q: QueryFn,
  table: string,
  columns: string[],
  rows: SqlParam[][],
): Promise<void> {
  if (rows.length === 0) return;
  const chunkSize = Math.max(1, Math.floor(30_000 / columns.length));
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    const params: SqlParam[] = [];
    const tuples = chunk.map((row) => {
      const placeholders = row.map((value) => {
        params.push(value);
        return `$${params.length}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    await q(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${tuples.join(", ")}`,
      params,
    );
  }
}

export const DEMO_PASSWORD = "demo1234";

/** Remove demo accounts (and all their data) that are older than 24 hours. */
export async function cleanupOldDemoUsers(): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await execute("DELETE FROM users WHERE is_demo = 1 AND created_at < $1", [cutoff]);
}

export async function createDemoUser(): Promise<{ userId: string; email: string; name: string }> {
  await cleanupOldDemoUsers();
  const email = `demo.${Date.now().toString(36)}.${Math.floor(Math.random() * 1e6).toString(36)}@fundora.app`;
  const name = "Riya Sharma";
  const userId = await createUser({
    name,
    email,
    passwordHash: hashPassword(DEMO_PASSWORD),
    isDemo: true,
  });
  await seedDemoData(userId);
  return { userId, email, name };
}

export async function seedDemoData(userId: string): Promise<void> {
  const now = new Date();
  const today = todayStr(now);
  const todayDay = now.getDate();
  const thisMonth = monthKeyFromDate(now);
  const prevMonth = addMonthsToKey(thisMonth, -1);

  const catRows = await query<{ id: string; type: TxType; name: string }>(
    "SELECT id, type, name FROM categories WHERE user_id = $1",
    [userId],
  );
  const cat = (type: TxType, name: string): string => {
    const row = catRows.find((c) => c.type === type && c.name === name);
    if (!row) throw new Error(`Missing demo category ${type}:${name}`);
    return row.id;
  };

  const txRows: SqlParam[][] = [];

  const addTx = (
    type: TxType,
    categoryName: string,
    amountMinor: number,
    date: string,
    paymentMethod: PaymentMethod,
    note: string,
  ) => {
    const stamp = `${date}T09:30:00.000Z`;
    txRows.push([
      newId(),
      userId,
      type,
      Math.round(amountMinor),
      cat(type, categoryName),
      date,
      paymentMethod,
      note,
      stamp,
      stamp,
    ]);
  };

  const inMonth = (monthKey: string, day: number): string => {
    const dim = Number(monthRange(monthKey).to.slice(8, 10));
    const safeDay = Math.min(day, dim);
    return `${monthKey}-${safeDay < 10 ? "0" : ""}${safeDay}`;
  };

  /* ------------------------------ current month ------------------------------ */
  const cur = (type: TxType, categoryName: string, amountMinor: number, day: number, method: PaymentMethod, note: string) => {
    if (day > todayDay) return;
    addTx(type, categoryName, amountMinor, inMonth(thisMonth, day), method, note);
  };

  cur("income", "Salary", 8_500_000, 1, "bank_transfer", "Monthly salary");
  cur("income", "Freelance", 1_600_000, 6, "bank_transfer", "Landing page project");
  cur("income", "Interest", 32_000, 15, "bank_transfer", "Savings account interest");

  cur("expense", "Rent", 1_800_000, 2, "bank_transfer", "Monthly house rent");
  cur("expense", "Food & Groceries", 245_000, 3, "upi", "Weekly groceries");
  cur("expense", "Transportation", 22_000, 3, "upi", "Metro card recharge");
  cur("expense", "Bills & Utilities", 145_000, 4, "upi", "Electricity bill");
  cur("expense", "Shopping", 449_900, 5, "credit_card", "Festive kurta set");
  cur("expense", "Food & Groceries", 128_000, 7, "cash", "Fruits and vegetables");
  cur("expense", "Bills & Utilities", 99_900, 8, "upi", "Home internet");
  cur("expense", "Transportation", 48_000, 9, "cash", "Auto fare");
  cur("expense", "Bills & Utilities", 74_900, 10, "upi", "Mobile recharge");
  cur("expense", "Food & Groceries", 212_000, 11, "debit_card", "Monthly pantry stock");
  cur("expense", "Shopping", 299_900, 12, "upi", "Wireless headphones");
  cur("expense", "Entertainment", 45_000, 13, "upi", "Movie night");
  cur("expense", "Transportation", 35_000, 14, "upi", "Cab rides");
  cur("expense", "Food & Groceries", 164_000, 15, "upi", "Groceries and snacks");
  cur("expense", "Health", 85_000, 16, "cash", "Pharmacy");
  cur("expense", "Entertainment", 89_900, 18, "credit_card", "Streaming annual plan");
  cur("expense", "Food & Groceries", 195_000, 19, "debit_card", "Weekend groceries");
  cur("expense", "Shopping", 165_000, 20, "debit_card", "Home decor");
  cur("expense", "Transportation", 64_000, 21, "debit_card", "Fuel top-up");
  cur("expense", "Food & Groceries", 89_000, 22, "upi", "Dinner with friends");

  /* ------------------------------ previous month ----------------------------- */
  const addPrev = (type: TxType, categoryName: string, amountMinor: number, day: number, method: PaymentMethod, note: string) => {
    addTx(type, categoryName, amountMinor, inMonth(prevMonth, day), method, note);
  };

  addPrev("income", "Salary", 8_500_000, 1, "bank_transfer", "Monthly salary");
  addPrev("income", "Freelance", 550_000, 12, "bank_transfer", "Logo design project");
  addPrev("income", "Interest", 30_000, 28, "bank_transfer", "Savings account interest");

  addPrev("expense", "Rent", 1_800_000, 2, "bank_transfer", "Monthly house rent");
  addPrev("expense", "Food & Groceries", 230_000, 2, "upi", "Weekly groceries");
  addPrev("expense", "Transportation", 22_000, 4, "upi", "Metro card recharge");
  addPrev("expense", "Bills & Utilities", 138_000, 5, "upi", "Electricity bill");
  addPrev("expense", "Food & Groceries", 275_000, 8, "debit_card", "Monthly pantry stock");
  addPrev("expense", "Shopping", 299_900, 6, "credit_card", "Running shoes");
  addPrev("expense", "Bills & Utilities", 99_900, 9, "upi", "Home internet");
  addPrev("expense", "Food & Groceries", 145_000, 13, "cash", "Fruits and vegetables");
  addPrev("expense", "Bills & Utilities", 74_900, 10, "upi", "Mobile recharge");
  addPrev("expense", "Transportation", 48_000, 11, "cash", "Auto fare");
  addPrev("expense", "Entertainment", 45_000, 14, "upi", "Movie night");
  addPrev("expense", "Education", 150_000, 16, "debit_card", "Online course");
  addPrev("expense", "Transportation", 35_000, 17, "upi", "Cab rides");
  addPrev("expense", "Health", 120_000, 18, "debit_card", "Dental check-up");
  addPrev("expense", "Food & Groceries", 72_000, 19, "upi", "Dinner out");
  addPrev("expense", "Shopping", 199_900, 21, "debit_card", "Kitchen organisers");
  addPrev("expense", "Transportation", 32_000, 22, "cash", "Bus pass");
  addPrev("expense", "Personal Care", 89_900, 23, "upi", "Salon visit");
  addPrev("expense", "Food & Groceries", 160_000, 24, "debit_card", "Weekend groceries");
  addPrev("expense", "Food & Groceries", 90_000, 27, "upi", "Groceries");
  addPrev("expense", "Entertainment", 29_900, 29, "upi", "Music subscription");

  /* -------------------------- older months for trends ------------------------ */
  const freelances = [400_000, 1_200_000, 750_000, 1_500_000];
  const travelMonthOffset = 3;

  for (let offset = 2; offset <= 5; offset++) {
    const month = addMonthsToKey(thisMonth, -offset);
    const rand = mulberry32(offset * 7919 + 17);
    const add = (type: TxType, categoryName: string, amountMinor: number, day: number, method: PaymentMethod, note: string) =>
      addTx(type, categoryName, round10(amountMinor), inMonth(month, day), method, note);

    add("income", "Salary", 8_500_000, 1, "bank_transfer", "Monthly salary");
    add("income", "Freelance", freelances[offset - 2], 8 + Math.floor(rand() * 14), "bank_transfer", "Freelance project");
    add("income", "Interest", 26_000 + Math.floor(rand() * 8_000), 27, "bank_transfer", "Savings account interest");

    add("expense", "Rent", 1_800_000, 2, "bank_transfer", "Monthly house rent");
    add("expense", "Food & Groceries", 210_000 + rand() * 50_000, 3, "upi", "Weekly groceries");
    add("expense", "Transportation", 21_000 + rand() * 6_000, 4, "upi", "Metro card recharge");
    add("expense", "Bills & Utilities", 130_000 + rand() * 35_000, 5, "upi", "Electricity bill");
    add("expense", "Shopping", 150_000 + rand() * 280_000, 6, "credit_card", "Online shopping");
    add("expense", "Food & Groceries", 120_000 + rand() * 45_000, 8, "cash", "Fruits and vegetables");
    add("expense", "Bills & Utilities", 99_900, 9, "upi", "Home internet");
    add("expense", "Bills & Utilities", 74_900, 10, "upi", "Mobile recharge");
    add("expense", "Transportation", 30_000 + rand() * 25_000, 11, "cash", "Auto fare");
    add("expense", "Food & Groceries", 230_000 + rand() * 60_000, 13, "debit_card", "Monthly pantry stock");
    add("expense", "Entertainment", 45_000 + rand() * 30_000, 14, "upi", "Movie night");
    add("expense", "Food & Groceries", 140_000 + rand() * 40_000, 17, "upi", "Groceries");
    add("expense", "Shopping", 90_000 + rand() * 190_000, 19, "debit_card", "Home essentials");
    add("expense", "Food & Groceries", 70_000 + rand() * 40_000, 21, "upi", "Dinner out");
    add("expense", "Transportation", 28_000 + rand() * 18_000, 22, "upi", "Cab rides");
    add("expense", "Food & Groceries", 150_000 + rand() * 50_000, 24, "debit_card", "Weekend groceries");
    add("expense", "Health", 60_000 + rand() * 90_000, 16, "cash", "Pharmacy");
    if (rand() > 0.4) add("expense", "Personal Care", 60_000 + rand() * 50_000, 23, "upi", "Salon visit");
    if (rand() > 0.5) add("expense", "Entertainment", 25_000 + rand() * 40_000, 26, "upi", "Subscriptions");
    if (offset === travelMonthOffset) add("expense", "Travel", 480_000, 15, "credit_card", "Weekend trip");
  }

  await withTransaction(async (q) => {
    await bulkInsert(
      q,
      "transactions",
      [
        "id",
        "user_id",
        "type",
        "amount_minor",
        "category_id",
        "date",
        "payment_method",
        "note",
        "created_at",
        "updated_at",
      ],
      txRows,
    );
  });

  /* --------------------------------- budgets --------------------------------- */
  await saveBudget(userId, {
    month: thisMonth,
    overallLimitMinor: 5_000_000,
    savingsTargetMinor: 6_000_000,
    categories: [
      { categoryId: cat("expense", "Rent"), limitMinor: 1_800_000 },
      { categoryId: cat("expense", "Food & Groceries"), limitMinor: 1_100_000 },
      { categoryId: cat("expense", "Shopping"), limitMinor: 800_000 },
      { categoryId: cat("expense", "Transportation"), limitMinor: 300_000 },
      { categoryId: cat("expense", "Bills & Utilities"), limitMinor: 400_000 },
      { categoryId: cat("expense", "Entertainment"), limitMinor: 200_000 },
    ],
  });
  await saveBudget(userId, {
    month: prevMonth,
    overallLimitMinor: 4_500_000,
    savingsTargetMinor: 4_500_000,
    categories: [
      { categoryId: cat("expense", "Rent"), limitMinor: 1_800_000 },
      { categoryId: cat("expense", "Food & Groceries"), limitMinor: 1_100_000 },
      { categoryId: cat("expense", "Shopping"), limitMinor: 600_000 },
      { categoryId: cat("expense", "Transportation"), limitMinor: 300_000 },
      { categoryId: cat("expense", "Bills & Utilities"), limitMinor: 400_000 },
      { categoryId: cat("expense", "Entertainment"), limitMinor: 200_000 },
    ],
  });

  /* ------------------------------- challenges -------------------------------- */
  const challengeRows: SqlParam[][] = [];
  const tileRows: SqlParam[][] = [];
  const eventRows: SqlParam[][] = [];

  const stampAt = (daysAgo: number, hour = 10): string => {
    const d = new Date(now.getTime() - daysAgo * 86_400_000);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };

  const seedChallenge = (opts: {
    templateKey: string;
    name: string;
    theme: string;
    status: "active" | "paused" | "completed";
    createdDaysAgo: number;
    savedPositions: number[];
    completedDaysAgo?: number;
    pausedDaysAgo?: number;
  }) => {
    const def = CHALLENGE_TEMPLATES.find((t) => t.key === opts.templateKey);
    if (!def) return;
    const id = newId();
    const createdAt = stampAt(opts.createdDaysAgo);
    const completedAt = opts.completedDaysAgo !== undefined ? stampAt(opts.completedDaysAgo) : null;
    challengeRows.push([
      id,
      userId,
      opts.name,
      def.key,
      def.targetMinor,
      opts.theme,
      opts.status,
      createdAt,
      completedAt,
      completedAt ?? createdAt,
    ]);

    const savedSet = new Set(opts.savedPositions);
    const rand = mulberry32(Number(def.key) + opts.createdDaysAgo * 7919 + 31);
    const tileAmounts = buildRandomTiles(def.targetMinor, def.tileAmountsMinor.length, rand);
    tileAmounts.forEach((amount, index) => {
      const position = index + 1;
      let savedAt: string | null = null;
      if (savedSet.has(position)) {
        const spread = Math.max(1, opts.createdDaysAgo - (opts.completedDaysAgo ?? 0) - 1);
        const daysAgo = Math.max(1, opts.createdDaysAgo - 1 - Math.floor(((position - 1) / tileAmounts.length) * spread));
        savedAt = stampAt(Math.min(daysAgo, opts.createdDaysAgo - 1), 9 + (position % 8));
        if (savedAt > nowIso()) savedAt = stampAt(1);
        eventRows.push([newId(), id, "saved", amount, position, savedAt]);
      }
      tileRows.push([newId(), id, position, amount, savedAt]);
    });
    eventRows.push([newId(), id, "created", 0, null, createdAt]);
    if (opts.completedDaysAgo !== undefined) {
      eventRows.push([newId(), id, "completed", 0, null, completedAt]);
    }
    if (opts.pausedDaysAgo !== undefined) {
      eventRows.push([newId(), id, "paused", 0, null, stampAt(opts.pausedDaysAgo)]);
    }
  };

  seedChallenge({
    templateKey: "20000",
    name: "₹20,000 Savings Challenge",
    theme: "emerald",
    status: "active",
    createdDaysAgo: 18,
    savedPositions: [1, 2, 4, 6, 7, 9, 11, 12, 14, 16, 19],
  });
  seedChallenge({
    templateKey: "5000",
    name: "₹5,000 Savings Challenge",
    theme: "golden_classic",
    status: "completed",
    createdDaysAgo: 72,
    savedPositions: Array.from({ length: 20 }, (_, i) => i + 1),
    completedDaysAgo: 21,
  });
  seedChallenge({
    templateKey: "100000",
    name: "₹1,00,000 Savings Challenge",
    theme: "dark_premium",
    status: "paused",
    createdDaysAgo: 32,
    savedPositions: [1, 2, 3],
    pausedDaysAgo: 6,
  });

  await withTransaction(async (q) => {
    await bulkInsert(
      q,
      "challenges",
      [
        "id",
        "user_id",
        "name",
        "template",
        "target_minor",
        "theme",
        "status",
        "created_at",
        "completed_at",
        "updated_at",
      ],
      challengeRows,
    );
    await bulkInsert(
      q,
      "challenge_tiles",
      ["id", "challenge_id", "position", "amount_minor", "saved_at"],
      tileRows,
    );
    await bulkInsert(
      q,
      "challenge_events",
      ["id", "challenge_id", "action", "amount_minor", "tile_position", "created_at"],
      eventRows,
    );
  });

  /* ---------------------------------- goals ---------------------------------- */
  const goalRows: SqlParam[][] = [];
  const entryRows: SqlParam[][] = [];
  const seedGoal = (opts: {
    name: string;
    targetMinor: number;
    targetDate: string;
    icon: string;
    color: string;
    createdDaysAgo: number;
    entries: { amountMinor: number; daysAgo: number; note: string }[];
  }) => {
    const id = newId();
    goalRows.push([
      id,
      userId,
      opts.name,
      opts.targetMinor,
      opts.targetDate,
      opts.icon,
      opts.color,
      stampAt(opts.createdDaysAgo),
      stampAt(1),
    ]);
    for (const entry of opts.entries) {
      const date = addDays(today, -entry.daysAgo);
      entryRows.push([newId(), id, userId, entry.amountMinor, entry.note, date, stampAt(entry.daysAgo)]);
    }
  };

  seedGoal({
    name: "Emergency Fund",
    targetMinor: 15_000_000,
    targetDate: addDays(today, 180),
    icon: "🛡️",
    color: "emerald",
    createdDaysAgo: 95,
    entries: [
      { amountMinor: 2_500_000, daysAgo: 90, note: "Starting cushion" },
      { amountMinor: 2_000_000, daysAgo: 60, note: "Freelance income" },
      { amountMinor: 1_700_000, daysAgo: 25, note: "Monthly transfer" },
    ],
  });
  seedGoal({
    name: "New Laptop",
    targetMinor: 7_500_000,
    targetDate: addDays(today, 120),
    icon: "💻",
    color: "ocean",
    createdDaysAgo: 50,
    entries: [
      { amountMinor: 1_200_000, daysAgo: 45, note: "First deposit" },
      { amountMinor: 950_000, daysAgo: 20, note: "Sold old tablet" },
      { amountMinor: 700_000, daysAgo: 4, note: "This month's saving" },
    ],
  });
  seedGoal({
    name: "Goa Trip",
    targetMinor: 3_000_000,
    targetDate: addDays(today, 90),
    icon: "✈️",
    color: "rose",
    createdDaysAgo: 35,
    entries: [
      { amountMinor: 600_000, daysAgo: 30, note: "Trip fund started" },
      { amountMinor: 300_000, daysAgo: 10, note: "Weekend savings" },
    ],
  });

  await withTransaction(async (q) => {
    await bulkInsert(
      q,
      "goals",
      ["id", "user_id", "name", "target_minor", "target_date", "icon", "color", "created_at", "updated_at"],
      goalRows,
    );
    await bulkInsert(
      q,
      "goal_entries",
      ["id", "goal_id", "user_id", "amount_minor", "note", "date", "created_at"],
      entryRows,
    );
  });
}
