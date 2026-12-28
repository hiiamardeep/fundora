import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import {
  execute,
  newId,
  nowIso,
  query,
  queryOne,
  withTransaction,
  type QueryFn,
} from "./db";
import { DEFAULT_CATEGORIES, type TxType } from "./catalog";
import type { ThemePreference, User } from "./types";

export const SESSION_COOKIE = "fundora_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  google_sub: string | null;
  currency: string;
  theme: string;
  notify_50: number;
  notify_80: number;
  notify_100: number;
  is_demo: number;
  created_at: string;
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || "";
  return raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  const admins = getAdminEmails();
  return admins.includes(email.trim().toLowerCase());
}

export function mapUser(row: UserRow): User {
  const theme: ThemePreference =
    row.theme === "light" || row.theme === "dark" ? row.theme : "system";
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    currency: row.currency,
    theme,
    notify50: !!row.notify_50,
    notify80: !!row.notify_80,
    notify100: !!row.notify_100,
    isDemo: !!row.is_demo,
    hasPassword: row.password_hash.length > 0,
    isAdmin: isAdminEmail(row.email),
    createdAt: row.created_at,
  };
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  // Google-only accounts store an empty password hash and cannot use password login.
  if (!hash) return false;
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isSecureRequest(request?: Request): boolean {
  const configured = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
  if (configured?.startsWith("https://")) return true;
  if (!request) return false;
  try {
    const proto = request.headers.get("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Create a DB session and set the HttpOnly session cookie. */
export async function createSession(
  userId: string,
  request?: Request,
  response?: NextResponse,
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await execute("DELETE FROM sessions WHERE expires_at <= $1", [Date.now()]);
  await execute(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)",
    [hashToken(token), userId, expiresAt, nowIso()],
  );

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(request),
    path: "/",
    expires: new Date(expiresAt),
  };

  if (response) {
    response.cookies.set(SESSION_COOKIE, token, cookieOptions);
  } else {
    const store = await cookies();
    store.set(SESSION_COOKIE, token, cookieOptions);
  }
}

/** Read the signed-in user from the session cookie, or null. */
export async function getSessionUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await queryOne<UserRow>(
    `SELECT u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [hashToken(token), Date.now()],
  );

  return row ? mapUser(row) : null;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/dashboard");
  return user;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await execute("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  }
  store.delete(SESSION_COOKIE);
}

/** Sign out every other device while keeping the current session alive. */
export async function revokeOtherSessions(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await execute("DELETE FROM sessions WHERE user_id = $1 AND token_hash != $2", [
      userId,
      hashToken(token),
    ]);
  } else {
    await execute("DELETE FROM sessions WHERE user_id = $1", [userId]);
  }
}

/** Lightweight CSRF protection: reject cross-site browser mutations. */
export function isSameOrigin(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return ip;
}

/* ---------------------------- login rate limiting --------------------------- */

interface Attempt {
  count: number;
  resetAt: number;
}

const globalForLimiter = globalThis as unknown as {
  __fundoraLoginAttempts?: Map<string, Attempt>;
};
const attempts = (globalForLimiter.__fundoraLoginAttempts ??= new Map<string, Attempt>());
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

export function isLoginRateLimited(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}

/* ------------------------------ account creation ----------------------------- */

export interface NewUserInput {
  name: string;
  email: string;
  passwordHash: string;
  isDemo?: boolean;
  googleSub?: string | null;
}

/** Insert a user with the default category set. Returns the new user id. */
export async function createUser(input: NewUserInput): Promise<string> {
  const userId = randomUUID();
  const now = nowIso();

  await withTransaction(async (q) => {
    await q(
      `INSERT INTO users (id, name, email, password_hash, google_sub, is_demo, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        input.name,
        input.email.toLowerCase(),
        input.passwordHash,
        input.googleSub ?? null,
        input.isDemo ? 1 : 0,
        now,
      ],
    );
    await seedDefaultCategories(userId, q);
  });
  return userId;
}

export async function seedDefaultCategories(
  userId: string,
  q: QueryFn = query,
): Promise<void> {
  const now = nowIso();
  const counters: Record<TxType, number> = { income: 0, expense: 0 };
  for (const category of DEFAULT_CATEGORIES) {
    counters[category.type] += 1;
    await q(
      `INSERT INTO categories (id, user_id, type, name, icon, sort_order, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        newId(),
        userId,
        category.type,
        category.name,
        category.icon,
        counters[category.type],
        now,
      ],
    );
  }
}

/* ------------------------------- Google sign-in ----------------------------- */

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

export class GoogleAccountConflictError extends Error {
  constructor() {
    super("This email is already linked to a different Google account.");
    this.name = "GoogleAccountConflictError";
  }
}

async function resolveGoogleUserOnce(profile: GoogleProfile): Promise<string> {
  const email = profile.email.trim().toLowerCase();
  return withTransaction(async (q) => {
    const bySub = (
      await q<{ id: string }>("SELECT id FROM users WHERE google_sub = $1", [profile.sub])
    )[0];
    if (bySub) return bySub.id;

    const byEmail = (
      await q<{ id: string; google_sub: string | null }>(
        "SELECT id, google_sub FROM users WHERE email = $1 FOR UPDATE",
        [email],
      )
    )[0];
    if (byEmail) {
      if (byEmail.google_sub && byEmail.google_sub !== profile.sub) {
        throw new GoogleAccountConflictError();
      }
      if (!byEmail.google_sub) {
        await q("UPDATE users SET google_sub = $1 WHERE id = $2", [profile.sub, byEmail.id]);
      }
      return byEmail.id;
    }

    const userId = newId();
    await q(
      `INSERT INTO users (id, name, email, password_hash, google_sub, is_demo, created_at)
       VALUES ($1, $2, $3, $4, $5, 0, $6)`,
      [userId, profile.name.slice(0, 60), email, "", profile.sub, nowIso()],
    );
    await seedDefaultCategories(userId, q);
    return userId;
  });
}

/**
 * Find the account for a verified Google profile, link it to an existing
 * email/password account, or create a new account with default categories.
 */
export async function resolveGoogleUser(profile: GoogleProfile): Promise<string> {
  try {
    return await resolveGoogleUserOnce(profile);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      // Two first-time Google sign-ins raced; the second pass finds the winner.
      return resolveGoogleUserOnce(profile);
    }
    throw error;
  }
}
