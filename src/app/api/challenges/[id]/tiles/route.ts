import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { setChallengeTile } from "@/lib/queries";
import { challengeTileSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, challengeTileSchema);
  if (!parsed.ok) return parsed.response;

  const result = await setChallengeTile(auth.user.id, id, parsed.data.tileId, parsed.data.saved);
  if (!result.ok) return jsonError(result.error, result.status);
  return jsonOk({ challenge: result.detail });
}
