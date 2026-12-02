import { NextRequest, NextResponse } from "next/server";
import { featureForPath, type MaintenanceStatus } from "@/lib/maintenancePolicy";

export const BILLING_PROJECT_SLUG = "blingd";
const hub = (process.env.TIMZI_HUB_URL || process.env.NEXT_PUBLIC_TIMZI_HUB_URL || "https://overseer.timzi.xyz").replace(/\/$/, "");

export async function readMaintenanceStatus(): Promise<MaintenanceStatus> {
  const response = await fetch(`${hub}/api/project-billing/${BILLING_PROJECT_SLUG}`, { next: { revalidate: 30 }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Maintenance billing is unavailable");
  const data = await response.json() as MaintenanceStatus;
  if (!Array.isArray(data.allowedAdminFeatures) || typeof data.planCode !== "string" || typeof data.locked !== "boolean") throw new Error("Invalid billing response");
  return data;
}

export async function enforceMaintenance(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/api/maintenance-billing" || path.startsWith("/_next")) return null;
  if (!path.startsWith("/api/") && !path.startsWith("/admin") && /\.[a-z0-9]+$/i.test(path)) return null;
  let feature = featureForPath(path);
  if (path === "/api/email/marketing") feature = "broadcasts";
  if (path.startsWith("/api/analytics/") && !["/api/analytics/track", "/api/analytics/heartbeat"].includes(path)) feature = "analytics";
  if (path === "/api/admin" && request.method === "POST") {
    const body = await request.clone().json().catch(() => null) as { collection?: unknown } | null;
    if (typeof body?.collection === "string") feature = featureForPath("/api/admin/" + body.collection);
  }
  const isAdmin = path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");
  if (isAdmin && !feature) return null;
  if (path.startsWith("/api/") && !feature) return null;
  if (["/auth", "/signin", "/signup", "/admin-google-callback", "/auth-callback"].some((prefix) => path.startsWith(prefix))) return null;
  let status: MaintenanceStatus;
  try { status = await readMaintenanceStatus(); }
  catch {
    return feature ? NextResponse.json({ error: "Plan access could not be checked. Please retry." }, { status: 503, headers: { "Cache-Control": "no-store" } }) : null;
  }
  if (feature && !status.allowedAdminFeatures.includes(feature)) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "This feature is not included in your maintenance plan.", code: "PLAN_FEATURE_LOCKED", feature }, { status: 403, headers: { "Cache-Control": "no-store" } });
    return NextResponse.redirect(new URL(`/admin/maintenance?feature=${encodeURIComponent(feature)}`, request.url));
  }
  if (!isAdmin && status.locked) return new NextResponse('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Temporarily unavailable</title></head><body style="margin:0;background:#000;color:#fff;min-height:100vh;display:grid;place-items:center;font-family:Arial,sans-serif;text-align:center"><main style="max-width:440px;padding:32px"><h1>Temporarily unavailable</h1><p>Please contact the site owner or TIMZI support for assistance.</p></main></body></html>', { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  return null;
}

