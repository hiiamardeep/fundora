import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { execute, nowIso } from "@/lib/db";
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

  const existing = await execute(
    "SELECT id FROM transactions WHERE id = $1 AND user_id = $2",
    [id, auth.user.id],
  );
  if (existing === 0) return jsonError("Transaction not found.", 404);

  const category = await getCategory(auth.user.id, data.categoryId);
  if (!category || category.type !== data.type) {
    return jsonError("Choose a category that matches this transaction type.");
  }

  await execute(
    `UPDATE transactions
     SET type = $1, amount_minor = $2, category_id = $3, date = $4, payment_method = $5, note = $6, updated_at = $7
     WHERE id = $8 AND user_id = $9`,
    [
      data.type,
      amount.minor,
      category.id,
      data.date,
      data.paymentMethod,
      data.note,
      nowIso(),
      id,
      auth.user.id,
    ],
  );

  return jsonOk({ id });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const changes = await execute("DELETE FROM transactions WHERE id = $1 AND user_id = $2", [
    id,
    auth.user.id,
  ]);
  if (changes === 0) return jsonError("Transaction not found.", 404);
  return jsonOk({ id });
}
