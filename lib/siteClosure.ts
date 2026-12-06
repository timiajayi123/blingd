import { TIMZI_SITE_LOCK_CSS, timziSiteLockCreditHtml } from "./timziSiteLockBranding";
import type { MaintenanceStatus } from "@/lib/maintenancePolicy";
export type SiteControl = {
  managed: boolean; mode: "inherit" | "open" | "locked" | "maintenance"; locked: boolean;
  heading: string; message: string; unlockAt: string | null;
};
export type SiteClosure = { mode: "billing" | "locked" | "maintenance"; heading: string; message: string; unlockAt: string | null };

export function effectiveSiteClosure(status: MaintenanceStatus, now = Date.now()): SiteClosure | null {
  if (status.locked) return { mode: "billing", heading: "Temporarily unavailable", message: status.message || "Please contact the site owner or TIMZI support for assistance.", unlockAt: null };
  const control = status.siteControl;
  if (!control?.managed || !["locked", "maintenance"].includes(control.mode)) return null;
  if (control.unlockAt && Number.isFinite(Date.parse(control.unlockAt)) && now >= Date.parse(control.unlockAt)) return null;
  return { mode: control.mode as "locked" | "maintenance", heading: control.heading || "Temporarily closed", message: control.message || "Please check back soon.", unlockAt: control.unlockAt };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]!));
}
export function siteClosureHtml(closure: SiteClosure) {
  const opening = closure.unlockAt && Number.isFinite(Date.parse(closure.unlockAt)) ? new Date(closure.unlockAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }) : null;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="15"><title>${escapeHtml(closure.heading)}</title><style>${TIMZI_SITE_LOCK_CSS}</style></head><body style="margin:0;background:#000;color:#fff;min-height:100vh;display:grid;place-items:center;font-family:Arial,sans-serif;text-align:center"><main style="max-width:560px;padding:32px"><p style="font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#aaa">${closure.mode === "maintenance" ? "Maintenance" : closure.mode === "billing" ? "Account notice" : "Storefront closed"}</p><h1 style="overflow-wrap:anywhere">${escapeHtml(closure.heading)}</h1><p style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7;color:#ccc">${escapeHtml(closure.message)}</p>${opening ? `<p>Scheduled reopening: ${escapeHtml(opening)} (Lagos)</p>` : ""}<a href="/admin" style="display:inline-block;margin-top:28px;color:#999;font-size:12px">Site owner access</a><footer style="margin-top:36px">${timziSiteLockCreditHtml()}</footer></main></body></html>`;
}
