import type { z } from "zod";
import { getSessionUser, isSameOrigin } from "./auth";

export { isSameOrigin };
import type { User } from "./types";

export function jsonError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}

export function jsonOk(data: object = {}, status = 200): Response {
  return Response.json({ ok: true, ...data }, { status });
}

export type AuthResult = { ok: true; user: User } | { ok: false; response: Response };

/** Verify same-origin and an active session for an API mutation or read. */
export async function authenticate(req: Request): Promise<AuthResult> {
  if (!isSameOrigin(req)) {
    return { ok: false, response: jsonError("Request blocked for security reasons.", 403) };
  }
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, response: jsonError("Please sign in to continue.", 401) };
  }
  return { ok: true, user };
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<ParseResult<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: jsonError("Invalid request body.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError(parsed.error.issues[0]?.message ?? "Please check your input."),
    };
  }
  return { ok: true, data: parsed.data };
}
