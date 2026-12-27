import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { execute, newId, nowIso } from "@/lib/db";
import { parseAmount } from "@/lib/money";
import { getCategory, listTransactions, type TxFilter } from "@/lib/queries";
import type { TxType } from "@/lib/catalog";
import { transactionSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const sort = searchParams.get("sort");
  const filter: TxFilter = {
    type: type === "income" || type === "expense" ? (type as TxType) : undefined,
    categoryId: searchParams.get("categoryId") || undefined,
    from: searchParams.get("from") || undefined,
    to: searchParams.get("to") || undefined,
    q: searchParams.get("q") || undefined,
    sort: sort === "oldest" ? "oldest" : "newest",
    page: Number(searchParams.get("page") ?? 1) || 1,
    pageSize: Number(searchParams.get("pageSize") ?? 20) || 20,
  };
  return Response.json({ ok: true, ...(await listTransactions(auth.user.id, filter)) });
}

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, transactionSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const amount = parseAmount(data.amount);
  if (!amount.ok) return jsonError(amount.error);

  const category = await getCategory(auth.user.id, data.categoryId);
  if (!category || category.type !== data.type) {
    return jsonError("Choose a category that matches this transaction type.");
  }

  const id = newId();
  const now = nowIso();
  await execute(
    `INSERT INTO transactions (id, user_id, type, amount_minor, category_id, date, payment_method, note, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      id,
      auth.user.id,
      data.type,
      amount.minor,
      category.id,
      data.date,
      data.paymentMethod,
      data.note,
      now,
      now,
    ],
  );

  return jsonOk({ id }, 201);
}
