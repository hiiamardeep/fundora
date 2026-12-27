import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { execute, queryOne, type SqlParam } from "@/lib/db";
import { isCurrencyCode } from "@/lib/money";
import { settingsSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, settingsSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const sets: string[] = [];
  const params: SqlParam[] = [];
  const add = (column: string, value: SqlParam) => {
    params.push(value);
    sets.push(`${column} = $${params.length}`);
  };

  if (data.name !== undefined) add("name", data.name);
  if (data.email !== undefined && data.email !== auth.user.email) {
    const taken = await queryOne("SELECT id FROM users WHERE email = $1 AND id != $2", [
      data.email,
      auth.user.id,
    ]);
    if (taken) return jsonError("That email is already used by another account.", 409);
    add("email", data.email);
  }
  if (data.currency !== undefined) {
    if (!isCurrencyCode(data.currency)) return jsonError("Choose a supported currency.");
    add("currency", data.currency);
  }
  if (data.theme !== undefined) add("theme", data.theme);
  if (data.notify50 !== undefined) add("notify_50", data.notify50 ? 1 : 0);
  if (data.notify80 !== undefined) add("notify_80", data.notify80 ? 1 : 0);
  if (data.notify100 !== undefined) add("notify_100", data.notify100 ? 1 : 0);

  if (sets.length > 0) {
    params.push(auth.user.id);
    await execute(`UPDATE users SET ${sets.join(", ")} WHERE id = $${params.length}`, params);
  }
  return jsonOk();
}
