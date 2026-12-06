import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { adminAuthOrigin } from "@/lib/adminAuthOrigin";
import { getAdminGoogleConfig } from "@/lib/adminGoogleConfig";

export async function GET(request: Request) {
  const origin = adminAuthOrigin(request);
  const { projectId, endpoint, configured } = getAdminGoogleConfig();
  if (!configured) {
    return NextResponse.redirect(new URL("/admin?authError=configuration", origin));
  }
  const state = randomBytes(32).toString("hex");
  const callback = new URL("/api/admin/google/callback", origin);
  callback.searchParams.set("state", state);
  const oauth = new URL(`${endpoint.replace(/\/$/, "")}/account/tokens/oauth2/google`);
  oauth.searchParams.set("project", projectId);
  oauth.searchParams.set("success", callback.toString());
  oauth.searchParams.set("failure", new URL("/admin?authError=google", origin).toString());
  // Initiate OAuth on the server, without the browser's shared Appwrite
  // session cookies. Visiting the Appwrite URL directly can instead try to
  // link the chosen Google identity to a different storefront account and
  // fail with user_already_exists. Appwrite's token flow supports server
  // initiation; our own state cookie binds the resulting login to this browser.
  let providerUrl: URL;
  try {
    const authorization = await fetch(oauth, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const location = authorization.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(authorization.status) || !location) {
      throw new Error("Appwrite did not return a Google authorization redirect");
    }
    providerUrl = new URL(location);
    if (providerUrl.protocol !== "https:" || providerUrl.hostname !== "accounts.google.com") {
      throw new Error("Unexpected Google authorization destination");
    }
  } catch {
    const failure = NextResponse.redirect(new URL("/admin?authError=google_start", origin));
    failure.headers.set("Cache-Control", "no-store");
    return failure;
  }
  const response = NextResponse.redirect(providerUrl);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("admin_google_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/admin/google", maxAge: 600 });
  return response;
}
