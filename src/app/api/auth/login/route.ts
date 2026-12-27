import {
  clearLoginFailures,
  createSession,
  getClientKey,
  isLoginRateLimited,
  recordLoginFailure,
  verifyPassword,
} from "@/lib/auth";
import { isSameOrigin, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Request blocked for security reasons.", 403);
  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;
  const { email, password } = parsed.data;

  const key = `${getClientKey(req)}:${email}`;
  if (isLoginRateLimited(key)) {
    return jsonError("Too many attempts. Please wait a few minutes and try again.", 429);
  }

  const row = getDb()
    .prepare("SELECT id, password_hash FROM users WHERE email = ?")
    .get(email) as { id: string; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    recordLoginFailure(key);
    return jsonError("Incorrect email or password.", 401);
  }

  clearLoginFailures(key);
  await createSession(row.id, req);
  return jsonOk({ userId: row.id });
}
