import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { parseOptionalAmount } from "@/lib/money";
import { getBudgetView, saveBudget } from "@/lib/queries";
import { budgetSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return jsonError("Choose a valid month.");
  return Response.json({ ok: true, budget: await getBudgetView(auth.user.id, month) });
}

export async function PUT(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, budgetSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const overall = parseOptionalAmount(data.overallLimit);
  if (!overall.ok) return jsonError(`Monthly budget: ${overall.error}`);
  const savings = parseOptionalAmount(data.savingsTarget);
  if (!savings.ok) return jsonError(`Savings target: ${savings.error}`);

  const categories: { categoryId: string; limitMinor: number }[] = [];
  for (const item of data.categories) {
    const limit = parseOptionalAmount(item.limit);
    if (!limit.ok) return jsonError(`Category limit: ${limit.error}`);
    if (limit.minor > 0) categories.push({ categoryId: item.categoryId, limitMinor: limit.minor });
  }

  const result = await saveBudget(auth.user.id, {
    month: data.month,
    overallLimitMinor: overall.minor,
    savingsTargetMinor: savings.minor,
    categories,
  });
  if (!result.ok) return jsonError(result.error);
  return jsonOk({ budget: result.budget });
}
