import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api-helpers";
import { PAYMENT_METHODS } from "@/lib/catalog";
import { formatTimestamp, todayStr, monthLabel } from "@/lib/dates";
import { query } from "@/lib/db";
import { minorToInput } from "@/lib/money";
import { getCategories, getChallengeDetail, listChallenges, listGoals, listTransactions } from "@/lib/queries";

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function paymentLabel(value: string): string {
  return PAYMENT_METHODS.find((p) => p.value === value)?.label ?? value;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Please sign in to continue.", 401);

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") === "csv" ? "csv" : "json";
  const today = todayStr();

  const all = await listTransactions(user.id, { page: 1, pageSize: 100 });
  // Export every transaction, not just the first page.
  const transactions: typeof all.items = [...all.items];
  for (let page = 2; page <= all.totalPages; page++) {
    transactions.push(...(await listTransactions(user.id, { page, pageSize: 100 })).items);
  }

  if (format === "csv") {
    const lines: string[] = [];
    lines.push(["Date", "Type", "Category", "Amount", "Currency", "Payment Method", "Note", "Recorded At"].map(csvCell).join(","));
    for (const tx of transactions) {
      lines.push(
        [
          tx.date,
          tx.type === "income" ? "Income" : "Expense",
          tx.categoryName,
          minorToInput(tx.amountMinor),
          user.currency,
          paymentLabel(tx.paymentMethod),
          tx.note,
          formatTimestamp(tx.createdAt),
        ]
          .map(csvCell)
          .join(","),
      );
    }
    return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fundora-transactions-${today}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const budgets = await query<{
    id: string;
    month: string;
    overall_limit_minor: number;
    savings_target_minor: number;
  }>(
    "SELECT id, month, overall_limit_minor, savings_target_minor FROM budgets WHERE user_id = $1 ORDER BY month ASC",
    [user.id],
  );
  const budgetCats = await query<{
    budget_id: string;
    category_id: string;
    name: string;
    limit_minor: number;
  }>(
    `SELECT bc.budget_id, bc.category_id, c.name, bc.limit_minor
     FROM budget_categories bc JOIN budgets b ON b.id = bc.budget_id JOIN categories c ON c.id = bc.category_id
     WHERE b.user_id = $1`,
    [user.id],
  );

  const challengeList = await listChallenges(user.id);
  const challenges = await Promise.all(
    challengeList.map(async (ch) => {
      const detail = await getChallengeDetail(user.id, ch.id);
      return {
        id: ch.id,
        name: ch.name,
        template: ch.template,
        theme: ch.theme,
        status: ch.status,
        target: minorToInput(ch.targetMinor),
        saved: minorToInput(ch.savedMinor),
        createdAt: ch.createdAt,
        completedAt: ch.completedAt,
        tiles:
          detail?.tiles.map((t) => ({
            position: t.position,
            amount: minorToInput(t.amountMinor),
            saved: t.saved,
            savedAt: t.savedAt,
          })) ?? [],
      };
    }),
  );

  const goals = (await listGoals(user.id)).map((g) => ({
    id: g.id,
    name: g.name,
    icon: g.icon,
    color: g.color,
    target: minorToInput(g.targetMinor),
    saved: minorToInput(g.savedMinor),
    targetDate: g.targetDate,
    createdAt: g.createdAt,
    entries: g.entries.map((e) => ({
      amount: minorToInput(e.amountMinor),
      direction: e.amountMinor < 0 ? "withdrawal" : "contribution",
      date: e.date,
      note: e.note,
    })),
  }));

  const categories = await getCategories(user.id);

  const payload = {
    app: "Fundora",
    exportedAt: new Date().toISOString(),
    currency: user.currency,
    profile: { name: user.name, email: user.email, memberSince: user.createdAt },
    categories: categories.map((c) => ({ type: c.type, name: c.name, icon: c.icon })),
    transactions: transactions.map((tx) => ({
      date: tx.date,
      type: tx.type,
      amount: minorToInput(tx.amountMinor),
      currency: user.currency,
      category: tx.categoryName,
      paymentMethod: paymentLabel(tx.paymentMethod),
      note: tx.note,
      recordedAt: tx.createdAt,
    })),
    budgets: budgets.map((b) => ({
      month: b.month,
      label: monthLabel(b.month),
      overallLimit: b.overall_limit_minor > 0 ? minorToInput(b.overall_limit_minor) : null,
      savingsTarget: b.savings_target_minor > 0 ? minorToInput(b.savings_target_minor) : null,
      categoryLimits: budgetCats
        .filter((c) => c.budget_id === b.id)
        .map((c) => ({ category: c.name, limit: minorToInput(c.limit_minor) })),
    })),
    savingsChallenges: challenges,
    savingsGoals: goals,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fundora-data-${today}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
