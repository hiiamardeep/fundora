import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, nowIso } from "./db";
import { DEFAULT_CATEGORIES, type TxType } from "./catalog";
import type { ThemePreference, User } from "./types";

export const SESSION_COOKIE = "fundora_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  currency: string;
  theme: string;
  notify_50: number;
  notify_80: number;
  notify_100: number;
  is_demo: number;
  created_at: string;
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
    createdAt: row.created_at,
  };
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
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
export async function createSession(userId: string, request?: Request): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const db = getDb();

  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(hashToken(token), userId, expiresAt, nowIso());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    expires: new Date(expiresAt),
  });
}

/** Read the signed-in user from the session cookie, or null. */
export async function getSessionUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = getDb()
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), Date.now()) as UserRow | undefined;

  return row ? mapUser(row) : null;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }
  store.delete(SESSION_COOKIE);
}

/** Sign out every other device while keeping the current session alive. */
export async function revokeOtherSessions(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb()
      .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
      .run(userId, hashToken(token));
  } else {
    getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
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
}

/** Insert a user with the default category set. Returns the new user id. */
export function createUser(input: NewUserInput): string {
  const db = getDb();
  const userId = randomUUID();
  const now = nowIso();

  const insert = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(userId, input.name, input.email.toLowerCase(), input.passwordHash, input.isDemo ? 1 : 0, now);
    seedDefaultCategories(userId);
  });
  insert();
  return userId;
}

export function seedDefaultCategories(userId: string): void {
  const db = getDb();
  const now = nowIso();
  const insert = db.prepare(
    `INSERT INTO categories (id, user_id, type, name, icon, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const counters: Record<TxType, number> = { income: 0, expense: 0 };
  for (const category of DEFAULT_CATEGORIES) {
    counters[category.type] += 1;
    insert.run(
      randomUUID(),
      userId,
      category.type,
      category.name,
      category.icon,
      counters[category.type],
      now,
    );
  }
}
