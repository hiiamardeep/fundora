import { authenticate, jsonError, jsonOk } from "@/lib/api-helpers";
import { deleteGoalEntry } from "@/lib/queries";

interface RouteContext {
  params: Promise<{ id: string; entryId: string }>;
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const { id, entryId } = await ctx.params;
  const result = await deleteGoalEntry(auth.user.id, id, entryId);
  if (!result.ok) return jsonError(result.error, 404);
  return jsonOk({ goal: result.goal });
}
