import { destroySession, isSameOrigin } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api-helpers";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Request blocked for security reasons.", 403);
  await destroySession();
  return jsonOk();
}
