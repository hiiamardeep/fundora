import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";
import { isCurrencyCode } from "@/lib/money";
import { settingsSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, settingsSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const db = getDb();
  const updates: string[] = [];
  const params: (string | number)[] = [];

  if (data.name !== undefined) {
    updates.push("name = ?");
    params.push(data.name);
  }
  if (data.email !== undefined && data.email !== auth.user.email) {
    const taken = db
      .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
      .get(data.email, auth.user.id);
    if (taken) return jsonError("That email is already used by another account.", 409);
    updates.push("email = ?");
    params.push(data.email);
  }
  if (data.currency !== undefined) {
    if (!isCurrencyCode(data.currency)) return jsonError("Choose a supported currency.");
    updates.push("currency = ?");
    params.push(data.currency);
  }
  if (data.theme !== undefined) {
    updates.push("theme = ?");
    params.push(data.theme);
  }
  if (data.notify50 !== undefined) {
    updates.push("notify_50 = ?");
    params.push(data.notify50 ? 1 : 0);
  }
  if (data.notify80 !== undefined) {
    updates.push("notify_80 = ?");
    params.push(data.notify80 ? 1 : 0);
  }
  if (data.notify100 !== undefined) {
    updates.push("notify_100 = ?");
    params.push(data.notify100 ? 1 : 0);
  }

  if (updates.length > 0) {
    db.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).run(...params, auth.user.id);
  }
  return jsonOk();
}
