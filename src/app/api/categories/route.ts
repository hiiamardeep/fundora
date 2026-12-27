import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { getDb, newId, nowIso } from "@/lib/db";
import { categoryCreateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, categoryCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { type, name, icon } = parsed.data;
  const db = getDb();

  const duplicate = db
    .prepare("SELECT id FROM categories WHERE user_id = ? AND type = ? AND name = ? COLLATE NOCASE")
    .get(auth.user.id, type, name);
  if (duplicate) return jsonError("You already have a category with that name.", 409);

  const maxRow = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM categories WHERE user_id = ? AND type = ?")
    .get(auth.user.id, type) as { max_order: number };

  const id = newId();
  db.prepare(
    `INSERT INTO categories (id, user_id, type, name, icon, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, auth.user.id, type, name, icon, maxRow.max_order + 1, nowIso());

  return jsonOk({ id }, 201);
}
