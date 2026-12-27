import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { changeChallengeStatus, getChallengeDetail } from "@/lib/queries";
import { challengeActionSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const detail = await getChallengeDetail(auth.user.id, id);
  if (!detail) return jsonError("Challenge not found.", 404);
  return jsonOk({ challenge: detail });
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, challengeActionSchema);
  if (!parsed.ok) return parsed.response;

  const result = await changeChallengeStatus(auth.user.id, id, parsed.data.action);
  if (!result.ok) return jsonError(result.error, result.status);
  if ("deleted" in result) return jsonOk({ deleted: true });
  return jsonOk({ challenge: result.detail });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const result = await changeChallengeStatus(auth.user.id, id, "delete");
  if (!result.ok) return jsonError(result.error, result.status);
  return jsonOk({ deleted: true });
}
