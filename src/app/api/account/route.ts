import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { destroySession, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { deleteAccountSchema } from "@/lib/validation";

export async function DELETE(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, deleteAccountSchema);
  if (!parsed.ok) return parsed.response;

  const db = getDb();
  const row = db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(auth.user.id) as { password_hash: string } | undefined;
  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return jsonError("Your password is incorrect.");
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(auth.user.id);
  await destroySession();
  return jsonOk();
}
