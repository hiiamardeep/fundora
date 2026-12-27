import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";
import { getCategory, getCategoryUsageCount } from "@/lib/queries";
import { categoryUpdateSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const parsed = await parseBody(req, categoryUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const category = getCategory(auth.user.id, id);
  if (!category) return jsonError("Category not found.", 404);

  const db = getDb();
  const duplicate = db
    .prepare("SELECT id FROM categories WHERE user_id = ? AND type = ? AND name = ? COLLATE NOCASE AND id != ?")
    .get(auth.user.id, category.type, parsed.data.name, id);
  if (duplicate) return jsonError("You already have a category with that name.", 409);

  db.prepare("UPDATE categories SET name = ?, icon = ? WHERE id = ? AND user_id = ?").run(
    parsed.data.name,
    parsed.data.icon,
    id,
    auth.user.id,
  );
  return jsonOk({ id });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const category = getCategory(auth.user.id, id);
  if (!category) return jsonError("Category not found.", 404);

  const used = getCategoryUsageCount(auth.user.id, id);
  if (used > 0) {
    return jsonError(
      `"${category.name}" is used by ${used} transaction${used === 1 ? "" : "s"}. Move or delete those transactions before removing it.`,
      409,
    );
  }

  getDb().prepare("DELETE FROM categories WHERE id = ? AND user_id = ?").run(id, auth.user.id);
  return jsonOk({ id });
}
