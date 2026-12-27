import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import {
  completeGoogleSignIn,
  getAppOrigin,
  getGoogleOAuthConfig,
  GOOGLE_STATE_COOKIE,
  isSecureAppOrigin,
  parseGoogleStateCookie,
  safeEqual,
  type GoogleErrorCode,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = getAppOrigin(request);
  const secure = isSecureAppOrigin(request);

  const clearStateCookie = (response: NextResponse) => {
    response.cookies.set(GOOGLE_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/api/auth/google",
      maxAge: 0,
    });
  };

  const fail = (error: GoogleErrorCode) => {
    const response = NextResponse.redirect(new URL(`/login?error=${error}`, origin));
    clearStateCookie(response);
    return response;
  };

  const config = getGoogleOAuthConfig(request);
  if (!config) return fail("google_not_configured");

  const url = new URL(request.url);
  const providerError = url.searchParams.get("error");
  if (providerError) {
    return fail(providerError === "access_denied" ? "google_cancelled" : "google_failed");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const store = await cookies();
  const saved = parseGoogleStateCookie(store.get(GOOGLE_STATE_COOKIE)?.value);
  if (!code || !state || !saved || !safeEqual(state, saved.state)) {
    return fail("google_state");
  }

  const result = await completeGoogleSignIn(config, code, saved.verifier);
  if (!result.ok) return fail(result.error);

  const response = NextResponse.redirect(new URL("/dashboard", origin));
  clearStateCookie(response);
  await createSession(result.userId, request, response);
  return response;
}
