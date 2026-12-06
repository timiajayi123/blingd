import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_SECONDS, createAdminSessionToken, isAllowedAdminEmail, secretsMatch } from "@/lib/adminAuth";
import { adminAuthOrigin } from "@/lib/adminAuthOrigin";
import { getAdminGoogleConfig } from "@/lib/adminGoogleConfig";
import { adminAppwriteRequest, adminAuthFailureDetails } from "@/lib/adminAppwriteRequest";

export async function GET(request: NextRequest) {
  const origin = adminAuthOrigin(request);
  const fail = (reason: string) => {
    const response = NextResponse.redirect(new URL(`/admin?authError=${reason}`, origin));
    response.cookies.set("admin_google_state", "", { path: "/api/admin/google", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  const params = request.nextUrl.searchParams;
  const state = request.cookies.get("admin_google_state")?.value;
  if (!state || !secretsMatch(params.get("state") || "", state)) return fail("state");
  const userId = params.get("userId"), secret = params.get("secret");
  if (!userId || !secret) return fail("oauth_callback");
  const { projectId, endpoint, configured } = getAdminGoogleConfig();
  if (!configured) return fail("configuration");
  let sessionSecret: string | undefined;
  let stage = "session_exchange";
  try {
    const session = await adminAppwriteRequest<{ secret?: string }>(endpoint, projectId, "/account/sessions/token", { key: process.env.APPWRITE_API_KEY!.trim() }, "POST", { userId, secret });
    if (!session.secret) return fail("session_secret");
    // Do not carry the API key into requests that must verify the user's identity.
    sessionSecret = session.secret;
    stage = "account_check";
    const [user, currentSession] = await Promise.all([
      adminAppwriteRequest<{ email: string; emailVerification: boolean }>(endpoint, projectId, "/account", { session: sessionSecret }),
      adminAppwriteRequest<{ provider: string }>(endpoint, projectId, "/account/sessions/current", { session: sessionSecret }),
    ]);
    if (currentSession.provider !== "google" || !user.emailVerification || !isAllowedAdminEmail(user.email)) return fail("denied");
    const token = createAdminSessionToken(user.email);
    if (!token) return fail("configuration");
    const response = NextResponse.redirect(new URL("/admin", origin));
    response.cookies.set(ADMIN_SESSION_COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ADMIN_SESSION_SECONDS });
    response.cookies.set("admin_google_state", "", { path: "/api/admin/google", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error: unknown) {
    console.error("Google admin login failed", { stage, ...adminAuthFailureDetails(error) });
    return fail(stage);
  } finally {
    if (sessionSecret) await adminAppwriteRequest<void>(endpoint, projectId, "/account/sessions/current", { session: sessionSecret }, "DELETE").catch(() => undefined);
  }
}
