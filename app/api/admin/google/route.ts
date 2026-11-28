import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/siteConfig";
import { getAdminGoogleConfig } from "@/lib/adminGoogleConfig";

export async function GET() {
  const { projectId, endpoint, configured } = getAdminGoogleConfig();
  if (!configured) {
    return NextResponse.redirect(new URL("/admin?authError=configuration", SITE_URL));
  }
  const state = randomBytes(32).toString("hex");
  const callback = new URL("/api/admin/google/callback", SITE_URL);
  callback.searchParams.set("state", state);
  const oauth = new URL(`${endpoint.replace(/\/$/, "")}/account/tokens/oauth2/google`);
  oauth.searchParams.set("project", projectId);
  oauth.searchParams.set("success", callback.toString());
  oauth.searchParams.set("failure", new URL("/admin?authError=google", SITE_URL).toString());
  const response = NextResponse.redirect(oauth);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("admin_google_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/admin/google", maxAge: 600 });
  return response;
}
