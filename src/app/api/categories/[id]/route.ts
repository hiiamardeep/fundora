import { authenticate, jsonError, jsonOk, parseBody } from "@/lib/api-helpers";
import { execute, queryOne } from "@/lib/db";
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

  const category = await getCategory(auth.user.id, id);
  if (!category) return jsonError("Category not found.", 404);

  const duplicate = await queryOne(
    "SELECT id FROM categories WHERE user_id = $1 AND type = $2 AND LOWER(name) = LOWER($3) AND id != $4",
    [auth.user.id, category.type, parsed.data.name, id],
  );
  if (duplicate) return jsonError("You already have a category with that name.", 409);

  await execute(
    "UPDATE categories SET name = $1, icon = $2 WHERE id = $3 AND user_id = $4",
    [parsed.data.name, parsed.data.icon, id, auth.user.id],
  );
  return jsonOk({ id });
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const category = await getCategory(auth.user.id, id);
  if (!category) return jsonError("Category not found.", 404);

  const used = await getCategoryUsageCount(auth.user.id, id);
  if (used > 0) {
    return jsonError(
      `"${category.name}" is used by ${used} transaction${used === 1 ? "" : "s"}. Move or delete those transactions before removing it.`,
      409,
    );
  }

  await execute("DELETE FROM categories WHERE id = $1 AND user_id = $2", [id, auth.user.id]);
  return jsonOk({ id });
}
