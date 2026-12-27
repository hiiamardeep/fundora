import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { goalInputFromBody } from "@/lib/goal-helpers";
import { deleteGoal, updateGoal } from "@/lib/queries";
import { goalSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, goalSchema);
  if (!parsed.ok) return parsed.response;
  const built = goalInputFromBody(parsed.data);
  if (!built.ok) return jsonError(built.error);

  const result = await updateGoal(auth.user.id, id, built.input);
  if (!result.ok) return jsonError(result.error, result.error === "Goal not found." ? 404 : 400);
  return jsonOk({ goal: result.goal });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const deleted = await deleteGoal(auth.user.id, id);
  if (!deleted) return jsonError("Goal not found.", 404);
  return jsonOk({ id });
}
