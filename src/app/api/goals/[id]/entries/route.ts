import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { parseAmount } from "@/lib/money";
import { addGoalEntry } from "@/lib/queries";
import { goalEntrySchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, goalEntrySchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const amount = parseAmount(data.amount);
  if (!amount.ok) return jsonError(amount.error);

  const signed = data.direction === "withdrawal" ? -amount.minor : amount.minor;
  const result = await addGoalEntry(auth.user.id, id, {
    amountMinor: signed,
    note: data.note,
    date: data.date,
  });
  if (!result.ok) {
    return jsonError(result.error, result.error === "Goal not found." ? 404 : 400);
  }
  return jsonOk({ goal: result.goal }, 201);
}
