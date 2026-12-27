import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { goalInputFromBody } from "@/lib/goal-helpers";
import { createGoal } from "@/lib/queries";
import { goalSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, goalSchema);
  if (!parsed.ok) return parsed.response;
  const built = goalInputFromBody(parsed.data);
  if (!built.ok) return jsonError(built.error);

  const result = await createGoal(auth.user.id, built.input);
  if (!result.ok) return jsonError(result.error);
  return jsonOk({ goal: result.goal }, 201);
}
