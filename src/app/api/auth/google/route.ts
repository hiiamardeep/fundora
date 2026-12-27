import { NextResponse } from "next/server";
import {
  buildGoogleAuthRequest,
  getAppOrigin,
  getGoogleOAuthConfig,
  GOOGLE_STATE_COOKIE,
  GOOGLE_STATE_TTL_SECONDS,
  isSecureAppOrigin,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = getAppOrigin(request);
  const config = getGoogleOAuthConfig(request);
  if (!config) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", origin));
  }

  const { url, state, verifier } = buildGoogleAuthRequest(config);
  const response = NextResponse.redirect(url);
  response.cookies.set(GOOGLE_STATE_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureAppOrigin(request),
    path: "/api/auth/google",
    maxAge: GOOGLE_STATE_TTL_SECONDS,
  });
  return response;
}
