import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { hashPassword, revokeOtherSessions, verifyPassword } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { passwordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, passwordSchema);
  if (!parsed.ok) return parsed.response;
  const { currentPassword, newPassword } = parsed.data;

  const row = await queryOne<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = $1",
    [auth.user.id],
  );
  if (!row) return jsonError("Account not found.", 404);

  // Accounts created with Google start without a password and can add one here.
  if (row.password_hash) {
    if (!currentPassword) return jsonError("Enter your current password.");
    if (!verifyPassword(currentPassword, row.password_hash)) {
      return jsonError("Your current password is incorrect.");
    }
    if (currentPassword === newPassword) {
      return jsonError("Choose a new password that's different from your current one.");
    }
  }

  await execute("UPDATE users SET password_hash = $1 WHERE id = $2", [
    hashPassword(newPassword),
    auth.user.id,
  ]);
  await revokeOtherSessions(auth.user.id);
  return jsonOk();
}
