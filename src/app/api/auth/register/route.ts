import { createSession, createUser, hashPassword } from "@/lib/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { queryOne } from "@/lib/db";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = await parseBody(req, registerSchema);
  if (!parsed.ok) return parsed.response;
  const { name, email, password } = parsed.data;

  const existing = await queryOne("SELECT id FROM users WHERE email = $1", [email]);
  if (existing) {
    return jsonError("An account with this email already exists. Try signing in instead.", 409);
  }

  const userId = await createUser({ name, email, passwordHash: hashPassword(password) });
  await createSession(userId, req);
  return jsonOk({ userId }, 201);
}
