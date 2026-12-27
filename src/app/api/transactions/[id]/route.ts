import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { getDb, nowIso } from "@/lib/db";
import { parseAmount } from "@/lib/money";
import { getCategory } from "@/lib/queries";
import { transactionSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, transactionSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const amount = parseAmount(data.amount);
  if (!amount.ok) return jsonError(amount.error);

  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM transactions WHERE id = ? AND user_id = ?")
    .get(id, auth.user.id);
  if (!existing) return jsonError("Transaction not found.", 404);

  const category = getCategory(auth.user.id, data.categoryId);
  if (!category || category.type !== data.type) {
    return jsonError("Choose a category that matches this transaction type.");
  }

  db.prepare(
    `UPDATE transactions
     SET type = ?, amount_minor = ?, category_id = ?, date = ?, payment_method = ?, note = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(data.type, amount.minor, category.id, data.date, data.paymentMethod, data.note, nowIso(), id, auth.user.id);

  return jsonOk({ id });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const result = getDb()
    .prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?")
    .run(id, auth.user.id);
  if (result.changes === 0) return jsonError("Transaction not found.", 404);
  return jsonOk({ id });
}
