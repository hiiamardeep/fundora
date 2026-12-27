import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { destroySession, verifyPassword } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { deleteAccountSchema } from "@/lib/validation";

export async function DELETE(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, deleteAccountSchema);
  if (!parsed.ok) return parsed.response;

  const row = await queryOne<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = $1",
    [auth.user.id],
  );
  if (!row) return jsonError("Account not found.", 404);

  // Google-only accounts have no password to confirm with.
  if (row.password_hash) {
    if (!parsed.data.password) return jsonError("Enter your password to confirm.");
    if (!verifyPassword(parsed.data.password, row.password_hash)) {
      return jsonError("Your password is incorrect.");
    }
  }

  await execute("DELETE FROM users WHERE id = $1", [auth.user.id]);
  await destroySession();
  return jsonOk();
}
