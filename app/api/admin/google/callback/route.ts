import { Account, Client } from "node-appwrite";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_SECONDS, createAdminSessionToken, isAllowedAdminEmail, secretsMatch } from "@/lib/adminAuth";
import { SITE_URL } from "@/lib/siteConfig";
import { getAdminGoogleConfig } from "@/lib/adminGoogleConfig";

export async function GET(request: NextRequest) {
  const fail = (reason: string) => {
    const response = NextResponse.redirect(new URL(`/admin?authError=${reason}`, SITE_URL));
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
  const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(process.env.APPWRITE_API_KEY!.trim());
  let account: Account | undefined;
  let stage = "session_exchange";
  try {
    const session = await new Account(client).createSession(userId, secret);
    if (!session.secret) return fail("session_secret");
    // Do not carry the API key into requests that must verify the user's identity.
    account = new Account(new Client().setEndpoint(endpoint).setProject(projectId).setSession(session.secret));
    stage = "account_check";
    const [user, currentSession] = await Promise.all([account.get(), account.getSession("current")]);
    if (currentSession.provider !== "google" || !user.emailVerification || !isAllowedAdminEmail(user.email)) return fail("denied");
    const token = createAdminSessionToken(user.email);
    if (!token) return fail("configuration");
    const response = NextResponse.redirect(new URL("/admin", SITE_URL));
    response.cookies.set(ADMIN_SESSION_COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ADMIN_SESSION_SECONDS });
    response.cookies.set("admin_google_state", "", { path: "/api/admin/google", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error: unknown) {
    const failure = error as { code?: unknown; type?: unknown };
    console.error("Google admin login failed", { stage, code: typeof failure.code === "number" ? failure.code : undefined, type: typeof failure.type === "string" ? failure.type : undefined });
    return fail(stage);
  } finally {
    await account?.deleteSession("current").catch(() => undefined);
  }
}
