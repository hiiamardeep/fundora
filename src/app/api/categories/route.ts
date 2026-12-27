import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { categoryCreateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(req, categoryCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { type, name, icon } = parsed.data;

  const duplicate = await queryOne(
    "SELECT id FROM categories WHERE user_id = $1 AND type = $2 AND LOWER(name) = LOWER($3)",
    [auth.user.id, type, name],
  );
  if (duplicate) return jsonError("You already have a category with that name.", 409);

  const maxRow = await queryOne<{ max_order: number }>(
    "SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM categories WHERE user_id = $1 AND type = $2",
    [auth.user.id, type],
  );

  const id = newId();
  await execute(
    `INSERT INTO categories (id, user_id, type, name, icon, sort_order, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, auth.user.id, type, name, icon, (maxRow?.max_order ?? 0) + 1, nowIso()],
  );

  return jsonOk({ id }, 201);
}
