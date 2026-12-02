import { NextRequest, NextResponse } from "next/server";
import { featureForPath, type MaintenanceStatus } from "@/lib/maintenancePolicy";
import { effectiveSiteClosure, siteClosureHtml } from "@/lib/siteClosure";

export const BILLING_PROJECT_SLUG = "blingd";
const hub = (process.env.TIMZI_HUB_URL || process.env.NEXT_PUBLIC_TIMZI_HUB_URL || "https://overseer.timzi.xyz").replace(/\/$/, "");

export async function readMaintenanceStatus(): Promise<MaintenanceStatus> {
  const response = await fetch(`${hub}/api/project-billing/${BILLING_PROJECT_SLUG}`, { next: { revalidate: 10 }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Maintenance billing is unavailable");
  const data = await response.json() as MaintenanceStatus;
  if (!Array.isArray(data.allowedAdminFeatures) || typeof data.planCode !== "string" || typeof data.locked !== "boolean") throw new Error("Invalid billing response");
  return data;
}

export async function enforceMaintenance(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/api/maintenance-billing" || path.startsWith("/_next")) return null;
  if (!path.startsWith("/api/") && !path.startsWith("/admin") && /\.[a-z0-9]+$/i.test(path) && (path.split("/").length === 2 || path.startsWith("/images/") || path.startsWith("/fonts/"))) return null;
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
  const closure = effectiveSiteClosure(status);
  if (!isAdmin && closure) return new NextResponse(siteClosureHtml(closure), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex" } });
  return null;
}

/** One browser-safe adapter used by every site's existing lock-status endpoint. */
export async function centralSiteLockResponse() {
  let status: MaintenanceStatus;
  try { status = await readMaintenanceStatus(); } catch { return null; }
  if (!status.siteControl?.managed && !status.locked) return null;
  const closure = effectiveSiteClosure(status);
  return NextResponse.json({
    isLocked: Boolean(closure), authorized: false, managedBy: "overseer",
    lockKind: closure?.mode ?? "open", allowPasswordUnlock: false,
    unlockAt: closure?.unlockAt ?? null,
    siteLockHeading: closure?.heading ?? "", siteLockDescription: closure?.message ?? "",
    success: true,
    lock: { enabled: Boolean(closure), lockDate: closure?.unlockAt ?? null,
      title: closure?.heading ?? "", message: closure?.message ?? "",
      brandName: BILLING_PROJECT_SLUG.toUpperCase(), logoUrl: "", hasPassword: false, managedBy: "overseer" },
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

