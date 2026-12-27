import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { copyBudgetFromPrevious } from "@/lib/queries";
import { budgetCopySchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, budgetCopySchema);
  if (!parsed.ok) return parsed.response;

  const result = await copyBudgetFromPrevious(auth.user.id, parsed.data.month);
  if (!result.ok) return jsonError(result.error, 404);
  return jsonOk({ budget: result.budget });
}
