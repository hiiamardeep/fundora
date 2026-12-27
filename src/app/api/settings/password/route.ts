import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { hashPassword, revokeOtherSessions, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { passwordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, passwordSchema);
  if (!parsed.ok) return parsed.response;
  const { currentPassword, newPassword } = parsed.data;

  const db = getDb();
  const row = db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(auth.user.id) as { password_hash: string } | undefined;
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return jsonError("Your current password is incorrect.");
  }
  if (currentPassword === newPassword) {
    return jsonError("Choose a new password that is different from your current one.");
  }

  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(newPassword), auth.user.id);
  await revokeOtherSessions(auth.user.id);
  return jsonOk();
}
