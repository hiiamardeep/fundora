import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  GoogleAccountConflictError,
  resolveGoogleUser,
  type GoogleProfile,
} from "./auth";

export const GOOGLE_STATE_COOKIE = "fundora_google_oauth";
export const GOOGLE_STATE_TTL_SECONDS = 10 * 60;

const DEFAULT_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const DEFAULT_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DEFAULT_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export type GoogleErrorCode =
  | "google_not_configured"
  | "google_cancelled"
  | "google_state"
  | "google_email_unverified"
  | "google_conflict"
  | "google_failed";

const GOOGLE_ERROR_MESSAGES: Record<GoogleErrorCode, string> = {
  google_not_configured:
    "Google sign-in isn't configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET and restart the server.",
  google_cancelled: "Google sign-in was cancelled.",
  google_state: "Your Google sign-in session expired. Please try again.",
  google_email_unverified:
    "Your Google email address isn't verified yet. Verify it with Google and try again.",
  google_conflict: "That email is already linked to a different Google account.",
  google_failed: "Couldn't sign in with Google. Please try again.",
};

export function googleErrorMessage(code: string | null | undefined): string | null {
  if (!code || !(code in GOOGLE_ERROR_MESSAGES)) return null;
  return GOOGLE_ERROR_MESSAGES[code as GoogleErrorCode];
}

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
  } catch {
    // Ignore malformed configuration values.
  }
  return null;
}

/**
 * Public origin of the app. Prefers explicit APP_URL (or Render's
 * RENDER_EXTERNAL_URL), then forwarded proxy headers, then the request URL.
 */
export function getAppOrigin(request: Request): string {
  const configured =
    normalizeOrigin(process.env.APP_URL) ?? normalizeOrigin(process.env.RENDER_EXTERNAL_URL);
  if (configured) return configured;

  const headers = request.headers;
  const host =
    headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headers.get("host")?.trim() ||
    "";
  let requestProto = "http";
  try {
    requestProto = new URL(request.url).protocol.replace(":", "");
  } catch {
    // Keep default.
  }
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || requestProto;
  if (host && (proto === "http" || proto === "https")) {
    try {
      const url = new URL(`${proto}://${host}`);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // Fall through to the request URL.
    }
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export function isSecureAppOrigin(request: Request): boolean {
  return getAppOrigin(request).startsWith("https://");
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
}

export function getGoogleOAuthConfig(request: Request): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  const origin = getAppOrigin(request);
  return {
    clientId,
    clientSecret,
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI?.trim() || `${origin}/api/auth/google/callback`,
    authorizeUrl: process.env.GOOGLE_OAUTH_AUTHORIZE_URL?.trim() || DEFAULT_AUTHORIZE_URL,
    tokenUrl: process.env.GOOGLE_OAUTH_TOKEN_URL?.trim() || DEFAULT_TOKEN_URL,
    userInfoUrl: process.env.GOOGLE_OAUTH_USERINFO_URL?.trim() || DEFAULT_USERINFO_URL,
  };
}

export function buildGoogleAuthRequest(config: GoogleOAuthConfig): {
  url: string;
  state: string;
  verifier: string;
} {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const url = new URL(config.authorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");

  return { url: url.toString(), state, verifier };
}

export function parseGoogleStateCookie(
  raw: string | undefined,
): { state: string; verifier: string } | null {
  if (!raw) return null;
  const separator = raw.indexOf(".");
  if (separator <= 0 || separator === raw.length - 1) return null;
  const state = raw.slice(0, separator);
  const verifier = raw.slice(separator + 1);
  if (!state || !verifier) return null;
  return { state, verifier };
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export type GoogleProfileResult =
  | { ok: true; profile: GoogleProfile }
  | { ok: false; error: GoogleErrorCode };

export async function fetchGoogleProfile(
  config: GoogleOAuthConfig,
  code: string,
  verifier: string,
): Promise<GoogleProfileResult> {
  try {
    const tokenRes = await fetch(config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      cache: "no-store",
    });
    if (!tokenRes.ok) return { ok: false, error: "google_failed" };
    const tokenData = (await tokenRes.json()) as { access_token?: unknown };
    if (typeof tokenData.access_token !== "string" || !tokenData.access_token) {
      return { ok: false, error: "google_failed" };
    }

    const userRes = await fetch(config.userInfoUrl, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!userRes.ok) return { ok: false, error: "google_failed" };
    const raw = (await userRes.json()) as Record<string, unknown>;

    const sub = typeof raw.sub === "string" ? raw.sub.trim() : "";
    const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
    if (!sub || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return { ok: false, error: "google_failed" };
    }
    const verified = raw.email_verified === true || raw.email_verified === "true";
    if (!verified) return { ok: false, error: "google_email_unverified" };

    const rawName = typeof raw.name === "string" ? raw.name.trim() : "";
    const name = (rawName || email.split("@")[0] || "Fundora User").slice(0, 60);
    return { ok: true, profile: { sub, email, name } };
  } catch {
    return { ok: false, error: "google_failed" };
  }
}

export type GoogleSignInResult =
  | { ok: true; userId: string }
  | { ok: false; error: GoogleErrorCode };

export async function completeGoogleSignIn(
  config: GoogleOAuthConfig,
  code: string,
  verifier: string,
): Promise<GoogleSignInResult> {
  const profileResult = await fetchGoogleProfile(config, code, verifier);
  if (!profileResult.ok) return profileResult;

  try {
    const userId = await resolveGoogleUser(profileResult.profile);
    return { ok: true, userId };
  } catch (error) {
    if (error instanceof GoogleAccountConflictError) {
      return { ok: false, error: "google_conflict" };
    }
    return { ok: false, error: "google_failed" };
  }
}
