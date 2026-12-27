import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { parseOptionalAmount } from "@/lib/money";
import { createChallenge } from "@/lib/queries";
import { challengeCreateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, challengeCreateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const target = parseOptionalAmount(data.target);
  if (!target.ok) return jsonError(target.error);

  const result = await createChallenge(auth.user.id, {
    template: data.template,
    name: data.name,
    theme: data.theme,
    targetMinor: target.minor || undefined,
    tileCount: data.tileCount,
    currency: auth.user.currency,
  });
  if (!result.ok) return jsonError(result.error);
  return jsonOk({ id: result.id }, 201);
}
